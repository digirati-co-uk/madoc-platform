import { presentation2Properties, restoreNormalizedProperties } from '../../iiif/export-properties';
import { requireIIIFResource } from '../../repository/iiif-annotations';
import { reconstructionProperties } from '../../iiif/reconstruct-properties';
import { JsonObject } from '../../iiif/types';
import { AnnotationPage } from '@iiif/presentation-3';
import { Vault } from '@iiif/helpers/vault';
import { sql } from 'slonik';
import type { Context } from 'koa';
import { deprecationGetItemsJson } from '../../deprecations/01-local-source-canvas';
import { gatewayHost } from '../../gateway/api.server';
import { RouteMiddleware } from '../../types/route-middleware';
import { IIIFBuilder } from '@iiif/builder';
import { NotFound } from '../../utility/errors/not-found';
import { createMetadataReducer, mapMetadata } from '../../utility/iiif-metadata';
import { getMetadata } from '../../utility/iiif-database-helpers';
import cache from 'memory-cache';

type IIIFExportRow = {
  derived__id: number;
  iiif__id: number;
  iiif__type: string;
  iiif__source: string;
  iiif__thumbnail: string | null;
  iiif__duration: number | null;
  iiif__height: number | null;
  iiif__width: number | null;
  iiif__nav_date: number | null;
  iiif__rights: string | null;
  iiif__viewing_direction: 0 | 1 | 2 | 3 | null;
  iiif__items_json: any | null;
  iiif__thumbnail_json: any | null;
  iiif__item_index?: number;
} & (
  | {
      linking__id: number;
      linking__uri: string;
      linking__type: string;
      linking__label: string | null;
      linking__property: string;
      linking__source: string | null;
      linking__file_path: string | null;
      linking__file_bucket: string | null;
      linking__file_hash: string | null;
      linking__motivation: string | null;
      linking__format: string | null;
      linking__properties: any | null;
    }
  | {
      linking__id: null;
      linking__uri: null;
      linking__type: null;
      linking__label: null;
      linking__property: null;
      linking__source: null;
      linking__file_path: null;
      linking__file_bucket: null;
      linking__file_hash: null;
      linking__motivation: null;
      linking__format: null;
      linking__properties: null;
    }
) &
  (
    | {
        metadata__id: number;
        metadata__key: string;
        metadata__value: string;
        metadata__language: string;
        metadata__source: string;
      }
    | {
        metadata__id: null;
        metadata__key: null;
        metadata__value: null;
        metadata__language: null;
        metadata__source: null;
      }
  );

const defaultCorsAllowHeaders = 'Accept, Content-Type, Authorization, Cache-Control, Pragma, X-Requested-With';
const madocIdTypes = new Set(['collection', 'manifest', 'canvas']);

function normaliseIiifType(type: unknown) {
  if (typeof type !== 'string') {
    return undefined;
  }
  const lowered = type.toLowerCase();
  const split = lowered.split(':');
  return split[split.length - 1];
}

function injectMadocIds(payload: any, madocIdsByResourceId: Map<string, number>) {
  if (!payload || typeof payload !== 'object') {
    return;
  }

  const visited = new Set<any>();
  const queue = [payload];

  while (queue.length) {
    const current = queue.shift();
    if (!current || typeof current !== 'object' || visited.has(current)) {
      continue;
    }
    visited.add(current);

    if (!Array.isArray(current)) {
      const resourceId = typeof current.id === 'string' ? current.id : undefined;
      const iiifType = normaliseIiifType(current.type);
      if (resourceId && iiifType && madocIdTypes.has(iiifType)) {
        const madocId = madocIdsByResourceId.get(resourceId);
        if (typeof madocId === 'number') {
          current['madoc:id'] = madocId;
        }
      }

      for (const value of Object.values(current)) {
        if (value && typeof value === 'object') {
          queue.push(value);
        }
      }
      continue;
    }

    for (const item of current) {
      if (item && typeof item === 'object') {
        queue.push(item);
      }
    }
  }
}

export function setManifestCorsHeaders(context: Context) {
  const requestOrigin = context.get('Origin') || '';
  const allowOrigin = requestOrigin || '*';
  const requestedHeaders = context.get('Access-Control-Request-Headers');
  const requestedPrivateNetwork = context.get('Access-Control-Request-Private-Network');
  const identitySeed = `${process.env.MADOC_INSTALLATION_CODE || 'madoc'}:${context.hostname}`.toLowerCase();
  const identityHex = Buffer.from(identitySeed, 'utf8').toString('hex').padEnd(12, '0').slice(0, 12);
  const privateNetworkAccessId = identityHex.match(/.{1,2}/g)?.join(':') || '00:00:00:00:00:00';
  const privateNetworkAccessName = identitySeed.replace(/[^a-z0-9_.-]/g, '-').slice(0, 248) || 'madoc-local';

  context.set('Access-Control-Allow-Origin', allowOrigin);
  context.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  context.set('Access-Control-Allow-Headers', requestedHeaders || defaultCorsAllowHeaders);
  context.set('Access-Control-Max-Age', '86400');
  context.set('Cross-Origin-Resource-Policy', 'cross-origin');
  context.set('Private-Network-Access-ID', privateNetworkAccessId);
  context.set('Private-Network-Access-Name', privateNetworkAccessName);
  context.vary('Origin');
  context.vary('Access-Control-Request-Headers');
  context.vary('Access-Control-Request-Private-Network');

  if (requestOrigin) {
    context.set('Access-Control-Allow-Credentials', 'true');
  }

  if (requestedPrivateNetwork === 'true' || !!requestOrigin) {
    context.set('Access-Control-Allow-Private-Network', 'true');
  }
}

export const siteManifestBuildOptions: RouteMiddleware<{
  slug: string;
  id: string;
  version: string;
  projectSlug?: string;
}> = async context => {
  setManifestCorsHeaders(context as unknown as Context);
  context.status = 204;
};

type IIIFBuildParams = {
  slug: string;
  id: string;
  version: string;
  projectSlug?: string;
};

export const siteCollectionBuild: RouteMiddleware<IIIFBuildParams> = context => buildIIIF(context, true);
export const siteManifestBuild: RouteMiddleware<IIIFBuildParams> = context => buildIIIF(context, false);

async function buildIIIF(context: Parameters<RouteMiddleware<IIIFBuildParams>>[0], collectionRoute: boolean) {
  const version = context.params.version;
  const debugParam = context.query.debug;
  const debugValue = Array.isArray(debugParam) ? debugParam[0] : debugParam;
  const debugEnabled =
    version === 'source' &&
    debugValue !== undefined &&
    debugValue !== null &&
    `${debugValue}`.toLowerCase() !== 'false' &&
    `${debugValue}` !== '0';
  const requestStart = process.hrtime.bigint();
  const debugSteps: Array<{ step: string; durationMs: number }> = [];
  const captureStep = (step: string, start: bigint) => {
    if (!debugEnabled) {
      return;
    }
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    debugSteps.push({ step, durationMs: Number(durationMs.toFixed(2)) });
  };
  const addDebugReport = (output: any) => {
    if (!debugEnabled) {
      return;
    }
    const totalMs = Number(process.hrtime.bigint() - requestStart) / 1_000_000;
    output.debug = {
      steps: debugSteps,
      totalMs: Number(totalMs.toFixed(2)),
    };
  };

  const { projectSlug } = context.params;
  const isAdmin = context.state.jwt?.site.id === context.state.site.id && !!context.state.jwt?.scope.includes('site.admin');
  const resourceInfo = await requireIIIFResource(
    context.connection,
    context.state.site.id,
    Number(context.params.id),
    isAdmin,
    collectionRoute || projectSlug ? { slug: projectSlug } : undefined
  );
  if (collectionRoute && resourceInfo.resource_type !== 'collection') throw new NotFound();
  // Collection contents vary by access and child publication, independently of the collection revision.
  const cacheable = !debugEnabled && resourceInfo.resource_type !== 'collection';
  const cacheKey = `build-manifest-${context.params.slug}-${context.params.id}-${context.params.version}-${context.params.projectSlug}`;
  const cacheLookupStart = process.hrtime.bigint();
  const cached = cache.get(cacheKey) as { revision: string; data: unknown } | null;
  captureStep('cache_lookup', cacheLookupStart);
  const noCacheHeader = (context.get('Cache-Control') || '').toLowerCase();

  setManifestCorsHeaders(context as unknown as Context);

  if (cacheable && cached?.revision === resourceInfo.revision && !noCacheHeader.includes('no-cache')) {
    context.set('Cache-Control', 'public, no-cache');
    context.set('X-Cache', 'HIT');
    context.response.body = cached.data;
    return;
  }

  const updateCache = (data: unknown) => {
    if (!cacheable) {
      context.set('Cache-Control', 'no-store');
      return;
    }
    cache.put(cacheKey, { revision: resourceInfo.revision, data }, 60 * 60 * 24);
    context.set('Cache-Control', 'public, no-cache');
  };

  const vault = new Vault();
  const builder = new IIIFBuilder(vault as any);
  const site = context.state.site;
  const siteSlug = context.params.slug;
  const manifestId = Number(context.params.id);

  const baseUrl = `${gatewayHost}/s/${siteSlug}`;
  const madocIdsByResourceId = new Map<string, number>();

  const rowsQueryStart = process.hrtime.bigint();
  const rows = await context.connection.any(sql<IIIFExportRow>`
      select
        -- Derived.
        derived_manifest.resource_id as derived__id,
        -- IIIF
        iiif.id as iiif__id,
        iiif.type as iiif__type,
        iiif.source as iiif__source,
        iiif.default_thumbnail as iiif__thumbnail,
        iiif.duration as iiif__duration,
        iiif.height as iiif__height,
        iiif.width as iiif__width,
        iiif.nav_date as iiif__nav_date,
        iiif.rights as iiif__rights,
        iiif.viewing_direction as iiif__viewing_direction,
        iiif.items_json as iiif__items_json,
        iiif.thumbnail_json as iiif__thumbnail_json,
        manifest_items.item_index as iiif__item_index,
        -- Metadata properties
        metadata.id as metadata__id,
        metadata.key as metadata__key,
        metadata.value as metadata__value,
        metadata.language as metadata__language,
        metadata.source as metadata__source,
        -- linking properties
        linking.id as linking__id,
        linking.uri as linking__uri,
        linking.type as linking__type,
        linking.label as linking__label,
        linking.property as linking__property,
        linking.source as linking__source,
        linking.file_path as linking__file_path,
        linking.file_bucket as linking__file_bucket,
        linking.file_hash as linking__file_hash,
        linking.motivation as linking__motivation,
        linking.format as linking__format,
        linking.properties as linking__properties

      from iiif_derived_resource derived_manifest
      -- get the list of canvases
      left join iiif_derived_resource_items manifest_items
        on derived_manifest.resource_id = manifest_items.resource_id and manifest_items.site_id = ${site.id}
        and (${isAdmin} or derived_manifest.resource_type <> 'collection' or exists (
          select 1 from iiif_derived_resource child
          where child.site_id = manifest_items.site_id and child.resource_id = manifest_items.item_id
            and child.published = true
        ))
      -- get the IIIF data for the manifest
      left join iiif_resource iiif on (derived_manifest.resource_id = iiif.id or manifest_items.item_id = iiif.id)
      -- get metadata
      left join iiif_metadata metadata on iiif.id = metadata.resource_id and metadata.site_id = ${site.id}
      -- get linking
      left join iiif_linking linking on iiif.id = linking.resource_id and linking.site_id = ${site.id} and linking.property <> 'annotations'

      where derived_manifest.resource_id = ${manifestId}
        and derived_manifest.site_id = ${site.id}
  `);
  captureStep('db_query', rowsQueryStart);

  function reduceIIIFExportRows(items: readonly IIIFExportRow[]) {
    const reducer = createMetadataReducer(r => ({ id: r.resource_id }));
    const state: {
      Resource: {
        [id: number]: {
          id: number;
          type: string;
          source: string;
          thumbnail: string | null;
          duration: number | null;
          height: number | null;
          width: number | null;
          nav_date: number | null;
          rights: string | null;
          viewing_direction: 0 | 1 | 2 | 3 | null;
          items?: any;
          thumbnail_json?: any;
        };
      };
      Linking: {
        [iiifId: number]: {
          [id: number]: {
            id: number;
            uri: string;
            type: string;
            label: string | null;
            property: string;
            source: string | null;
            file_path: string | null;
            file_bucket: string | null;
            file_hash: string | null;
            motivation: string | null;
            format: string | null;
            properties: any | null;
          };
        };
      };
      Relations: { [id: number]: Array<{ order: number; id: number }> };
      Metadata: {
        [iiifId: number]: {
          [key: string]: any;
        };
      };
    } = {
      Linking: {},
      Resource: {},
      Relations: {},
      Metadata: {},
    };
    const processedMetadataIds = [];
    const processedIIIFIds = [];
    const processedLinking = [];

    for (const item of items) {
      // Relations.
      if (item.derived__id !== item.iiif__id) {
        state.Relations[item.derived__id] = state.Relations[item.derived__id] ? state.Relations[item.derived__id] : [];
        if (!state.Relations[item.derived__id].find(i => i.id === item.iiif__id)) {
          state.Relations[item.derived__id].push({
            id: item.iiif__id,
            order: item.iiif__item_index || 0,
          });
        }
      }

      // Metadata
      if (item.metadata__id !== null && processedMetadataIds.indexOf(item.metadata__id) === -1) {
        state.Metadata = reducer(state.Metadata, {
          key: item.metadata__key,
          language: item.metadata__language,
          value: item.metadata__value,
          resource_id: item.iiif__id,
          source: item.metadata__source,
        });
        processedMetadataIds.push(item.metadata__id);
      }

      if (item.iiif__id !== null && processedIIIFIds.indexOf(item.iiif__id) === -1) {
        state.Resource[item.iiif__id] = {
          id: item.iiif__id,
          type: item.iiif__type,
          source: item.iiif__source,
          thumbnail: item.iiif__thumbnail,
          duration: item.iiif__duration,
          height: item.iiif__height,
          width: item.iiif__width,
          nav_date: item.iiif__nav_date,
          rights: item.iiif__rights,
          viewing_direction: item.iiif__viewing_direction,
          items: item.iiif__items_json || undefined,
          thumbnail_json: item.iiif__thumbnail_json || undefined,
        };

        processedIIIFIds.push(item.iiif__id);
      }

      if (item.linking__id !== null && processedLinking.indexOf(item.linking__id) === -1) {
        state.Linking[item.iiif__id] = state.Linking[item.iiif__id] ? state.Linking[item.iiif__id] : {};
        state.Linking[item.iiif__id][item.linking__id] = {
          id: item.linking__id,
          uri: item.linking__uri,
          type: item.linking__type,
          label: item.linking__label,
          property: item.linking__property,
          source: item.linking__source,
          file_path: item.linking__file_path,
          file_bucket: item.linking__file_bucket,
          file_hash: item.linking__file_hash,
          motivation: item.linking__motivation,
          format: item.linking__format,
          properties: item.linking__properties,
        };

        processedLinking.push(item.linking__id);
      }
    }

    return state;
  }

  const reduceRowsStart = process.hrtime.bigint();
  const table = reduceIIIFExportRows(rows);
  captureStep('reduce_rows', reduceRowsStart);
  const manifestRow = table.Resource[manifestId];

  // Shim for canvases.
  const canvasShimStart = process.hrtime.bigint();
  for (const canvas of Object.values(table.Resource)) {
    if (canvas.type === 'canvas') {
      if (!canvas.items) {
        const resp = await deprecationGetItemsJson({
          connection: context.connection,
          row: {
            id: canvas.id,
            width: canvas.width,
            height: canvas.height,
            items_json: canvas.items,
            thumbnail_json: canvas.thumbnail_json,
            local_source: null,
          },
        });

        canvas.height = resp.height;
        canvas.width = resp.width;
        canvas.items = resp.items;
      }
    }
  }
  captureStep('canvas_items_shim', canvasShimStart);

  const configOptions = {
    includeSearchService: false, // The search service doesn't appear to be working.
    addUniversalAnnotations: true,
    includeManifestHomepage: false, // Serializer not working for homepage.
    includeCanvasHomepage: false, // Serializer not working for homepage.
    jsonModels: true,
    sourceIds: false, // Source IDs supported in theory for both P2 and P3. Version = source is the same as P3.
  };

  const useSourceIds = version === 'source' || configOptions.sourceIds;

  if (manifestRow.type === 'collection') {
    const collectionRow = manifestRow;
    const newCollectionId = projectSlug
      ? `${baseUrl}/madoc/api/projects/${projectSlug}/export/manifest/${manifestId}/${version}`
      : collectionRow.source && useSourceIds
        ? collectionRow.source
        : `${baseUrl}/madoc/api/collections/${manifestId}/export/${version}`;
    madocIdsByResourceId.set(newCollectionId, collectionRow.id);

    const buildCollectionStart = process.hrtime.bigint();
    const newCollection = builder.createCollection(newCollectionId, collection => {
      const collectionMetadata = table.Metadata[collectionRow.id] || {};
      //
      collection.setLabel(collectionMetadata.label);

      const collectionItems = (table.Relations[manifestId] || [])
        .sort((a, b) => a.order - b.order)
        .map(c => table.Resource[c.id]);

      for (const itemRow of collectionItems) {
        if (itemRow.type === 'manifest' || itemRow.type === 'collection') {
          const newManifestId = projectSlug
            ? `${baseUrl}/madoc/api/projects/${projectSlug}/export/manifest/${itemRow.id}/${version}`
            : itemRow.source && useSourceIds
              ? itemRow.source
              : `${baseUrl}/madoc/api/${itemRow.type}s/${itemRow.id}/export/${version}`;
          madocIdsByResourceId.set(newManifestId, itemRow.id);
          const fn: 'createManifest' =
            itemRow.type === 'collection' ? ('createCollection' as 'createManifest') : 'createManifest';
          collection[fn](newManifestId, manifest => {
            const manifestMetadata = table.Metadata[itemRow.id] || {};
            if (itemRow.thumbnail) {
              manifest.addThumbnail({
                id: itemRow.thumbnail,
                type: 'Image',
                format: 'image/jpeg',
              });
            }
            // Metadata / descriptive.
            manifest.setLabel(manifestMetadata.label);

            if (manifestMetadata.summary) {
              manifest.setSummary(manifestMetadata.summary);
            }
          });
        }
      }

      if (collectionMetadata.summary) {
        collection.setSummary(collectionMetadata.summary);
      }

      if (collectionMetadata.metadata) {
        collection.setMetadata(collectionMetadata.metadata);
      }

      if (collectionMetadata.requiredStatement) {
        collection.setRequiredStatement(collectionMetadata.requiredStatement);
      }
      if (collectionRow.thumbnail) {
        collection.addThumbnail({
          id: collectionRow.thumbnail,
          type: 'Image',
          format: 'image/jpeg',
        });
      }
    });
    captureStep('build_collection', buildCollectionStart);

    switch (version) {
      case 'normalized':
        injectMadocIds(vault.getState().iiif, madocIdsByResourceId);
        context.response.body = {
          collectionId: newCollection.id,
          madocId: collectionRow.id,
          store: vault.getState().iiif,
        };
        break;
      case '3.0':
      case 'source': {
        context.response.status = 200;
        const serializeCollectionStart = process.hrtime.bigint();
        const collectionJson: any = builder.toPresentation3({ id: newCollection.id, type: 'Collection' });
        collectionJson['@context'] = 'http://iiif.io/api/presentation/3/context.json';
        injectMadocIds(collectionJson, madocIdsByResourceId);
        captureStep('serialize_source', serializeCollectionStart);
        addDebugReport(collectionJson);
        context.response.body = collectionJson;
        updateCache(collectionJson);
        return;
      }
      case '2.1': {
        context.response.status = 200;
        const collectionJson: any = builder.toPresentation2({ id: newCollection.id, type: 'Collection' });
        collectionJson['@context'] = 'http://iiif.io/api/presentation/2/context.json';
        injectMadocIds(collectionJson, madocIdsByResourceId);
        context.response.body = collectionJson;
        updateCache(collectionJson);
        return;
      }
      default:
        context.status = 404;
        return;
    }

    return;
  }

  if (manifestRow.type !== 'manifest') {
    throw new NotFound();
  }

  const newManifestId =
    manifestRow.source && useSourceIds
      ? manifestRow.source
      : `${baseUrl}/madoc/api/manifests/${manifestId}/export/${version}`;
  madocIdsByResourceId.set(newManifestId, manifestRow.id);

  const buildManifestStart = process.hrtime.bigint();
  const newManifest = builder.createManifest(newManifestId, manifest => {
    const manifestMetadata = table.Metadata[manifestRow.id] || {};
    const manifestLinking = Object.values(table.Linking[manifestRow.id] || {});
    // Manifest properties.
    if (configOptions.includeSearchService) {
      manifest.addServiceProperty({
        '@context': 'http://iiif.io/api/search/0/context.json',
        id: `${baseUrl}/madoc/api/manifests/${manifestId}/search/1.0`,
        profile: 'http://iiif.io/api/search/0/search',
        label: 'Search within',
      } as any);
    }
    if (configOptions.includeManifestHomepage) {
      if (projectSlug) {
        manifest.setHomepage({
          id: `${baseUrl}/projects/${projectSlug}/manifests/${manifestRow.id}`,
          type: 'Text',
          label: { en: ['View on Madoc'] },
          format: 'text/html',
        } as any);
      } else {
        manifest.setHomepage({
          id: `${baseUrl}/manifests/${manifestRow.id}`,
          type: 'Text',
          label: { en: ['View on Madoc'] },
          format: 'text/html',
        } as any);
      }
    }
    if (manifestRow.thumbnail) {
      manifest.addThumbnail({
        id: manifestRow.thumbnail,
        type: 'Image',
        format: 'image/jpeg',
      });
    }
    if (manifestRow.rights) {
      manifest.setRights(manifestRow.rights);
    }
    if (manifestRow.viewing_direction) {
      manifest.setViewingDirection(manifestRow.viewing_direction);
    }

    // Metadata / descriptive.
    manifest.setLabel(manifestMetadata.label);

    if (manifestMetadata.summary) {
      manifest.setSummary(manifestMetadata.summary);
    }

    if (manifestMetadata.metadata) {
      manifest.setMetadata(manifestMetadata.metadata);
    }

    if (manifestMetadata.requiredStatement) {
      manifest.setRequiredStatement(manifestMetadata.requiredStatement);
    }

    const mapNormalLink = (link: any) => ({
      id: link.uri,
      type: link.type as any,
      format: link.format || undefined,
      ...(link.properties || {}),
    });

    for (const linking of manifestLinking) {
      switch (linking.property) {
        case 'seeAlso':
          manifest.addSeeAlso(mapNormalLink(linking));
          break;
        case 'service':
          manifest.addServiceProperty(mapNormalLink(linking));
          break;
        case 'homepage':
          manifest.setHomepage(mapNormalLink(linking));
          break;
        case 'rendering':
          manifest.addRendering(mapNormalLink(linking));
          break;
        case 'partOf':
          manifest.isPartOf({
            id: linking.uri,
            type: linking.type as any,
            ...(linking.properties || {}),
          });
          break;
        case 'start':
          manifest.setStart({
            id: linking.uri,
            type: linking.type as any,
            ...(linking.properties || {}),
          });
          break;
        case 'services':
          manifest.addServicesProperty(mapNormalLink(linking));
          break;
      }
    }

    const canvases = (table.Relations[manifestId] || [])
      .sort((a, b) => a.order - b.order)
      .map(c => table.Resource[c.id]);

    for (const canvasRow of canvases) {
      // const newCanvasId = canvasRow.source && useSourceIds ? canvasRow.source : `${manifest.id}/c${canvasRow.id}`;
      const newCanvasId = canvasRow.source; // Removed due to IIIF compatibility.
      if (newCanvasId) {
        madocIdsByResourceId.set(newCanvasId, canvasRow.id);
      }
      manifest.createCanvas(newCanvasId, canvas => {
        const canvasMetadata = table.Metadata[canvasRow.id] || {};
        const canvasLinking = Object.values(table.Linking[canvasRow.id] || {});

        canvas.setHeight(canvasRow.height || 0);
        canvas.setWidth(canvasRow.width || 0);
        if (canvasRow.duration) {
          canvas.setDuration(canvasRow.duration);
        }

        if (canvasRow.thumbnail) {
          canvas.addThumbnail({
            id: canvasRow.thumbnail,
            type: 'Image',
            format: 'image/jpeg',
          });
        }
        if (canvasRow.rights) {
          canvas.setRights(canvasRow.rights);
        }
        if (canvasRow.viewing_direction) {
          canvas.setViewingDirection(canvasRow.viewing_direction);
        }

        // Metadata / descriptive.
        canvas.setLabel(canvasMetadata.label);

        if (canvasMetadata.summary) {
          canvas.setSummary(canvasMetadata.summary);
        }

        if (canvasMetadata.metadata) {
          canvas.setMetadata(canvasMetadata.metadata);
        }

        if (canvasMetadata.requiredStatement) {
          canvas.setRequiredStatement(canvasMetadata.requiredStatement);
        }

        for (const linking of canvasLinking) {
          switch (linking.property) {
            case 'seeAlso':
              canvas.addSeeAlso(mapNormalLink(linking));
              break;
            case 'service':
              canvas.addServiceProperty(mapNormalLink(linking));
              break;
            case 'homepage':
              canvas.setHomepage(mapNormalLink(linking));
              break;
            case 'rendering':
              canvas.addRendering(mapNormalLink(linking));
              break;
            case 'partOf':
              canvas.isPartOf({
                id: linking.uri,
                type: linking.type as any,
                ...(linking.properties || {}),
              });
              break;
            case 'start':
              canvas.setStart({
                id: linking.uri,
                type: linking.type as any,
                ...(linking.properties || {}),
              });
              break;
          }
        }

        const annoVer = configOptions.sourceIds ? 'source' : version;

        if (configOptions.addUniversalAnnotations) {
          const format = version !== '2.1' ? 'w3c-annotation' : 'open-annotation';
          canvas.addAnnotations({
            id: projectSlug
              ? `${baseUrl}/madoc/api/canvases/${canvasRow.id}/models?format=${format}&version=${annoVer}&m=${manifestId}&selectors=true&project_id=${encodeURIComponent(projectSlug)}`
              : `${baseUrl}/madoc/api/canvases/${canvasRow.id}/models?format=${format}&version=${annoVer}&m=${manifestId}&selectors=true`,
            type: 'AnnotationPage',
            label: { none: ['Annotations'] },
          });
        }
        if (configOptions.jsonModels) {
          canvas.addSeeAlso({
            id: projectSlug
              ? `${baseUrl}/madoc/api/canvases/${canvasRow.id}/models?format=json&version=${annoVer}&m=${manifestId}&selectors=true&project_id=${encodeURIComponent(projectSlug)}`
              : `${baseUrl}/madoc/api/canvases/${canvasRow.id}/models?format=json&version=${annoVer}&m=${manifestId}&selectors=true`,
            type: 'Dataset',
            format: 'application/json',
            profile: 'https://madoc.io/capture-models/json/v1.0',
          } as any);
        }

        if (configOptions.includeCanvasHomepage) {
          if (projectSlug) {
            canvas.setHomepage({
              id: `${baseUrl}/projects/${projectSlug}/manifests/${manifestRow.id}/c/${canvasRow.id}`,
              type: 'Text',
              label: { en: ['View on Madoc'] },
              format: 'text/html',
            } as any);
          } else {
            canvas.setHomepage({
              id: `${baseUrl}/manifests/${manifestRow.id}/c/${canvasRow.id}`,
              type: 'Text',
              label: { en: ['View on Madoc'] },
              format: 'text/html',
            } as any);
          }
        }

        // Annotation pages
        if (canvasRow.items) {
          for (const item of canvasRow.items as AnnotationPage[]) {
            canvas.createAnnotationPage(item.id, annotationPage => {
              if (item.items) {
                for (const annotation of item.items) {
                  annotationPage.createAnnotation(annotation as any);
                }
              }
            });
          }
        }
      });
    }
  });
  captureStep('build_manifest', buildManifestStart);

  const decorate = await reconstructionProperties(
    context.connection,
    site.id,
    Object.values(table.Resource).map(row => row.id),
    baseUrl,
    version
  );
  const reconstructed = decorate(
    builder.toPresentation3({ id: newManifest.id, type: 'Manifest' }) as unknown as JsonObject,
    manifestId
  );

  switch (version) {
    case 'normalized': {
      const normalizedVault = new Vault();
      normalizedVault.loadSync(newManifest.id, structuredClone(reconstructed));
      const normalized = normalizedVault.getState().iiif;
      const manifestEntities = { ...normalized.entities.Manifest };
      manifestEntities[newManifest.id] = restoreNormalizedProperties(manifestEntities[newManifest.id], reconstructed);
      const canvasEntities = { ...normalized.entities.Canvas };
      for (const canvas of (reconstructed.items || []) as JsonObject[]) {
        const id = canvas.id as string;
        canvasEntities[id] = restoreNormalizedProperties(canvasEntities[id], canvas);
      }
      const store = {
        ...normalized,
        entities: { ...normalized.entities, Manifest: manifestEntities, Canvas: canvasEntities },
      };
      injectMadocIds(store, madocIdsByResourceId);
      context.response.body = {
        manifestId: newManifest.id,
        madocId: manifestRow.id,
        store,
      };
      break;
    }
    case '3.0':
    case 'source': {
      context.response.status = 200;
      const serializeManifestStart = process.hrtime.bigint();
      const manifestJson = reconstructed;
      manifestJson['@context'] = manifestJson['@context'] || 'http://iiif.io/api/presentation/3/context.json';
      injectMadocIds(manifestJson, madocIdsByResourceId);
      captureStep('serialize_source', serializeManifestStart);
      addDebugReport(manifestJson);
      context.response.body = manifestJson;
      updateCache(manifestJson);
      return;
    }
    case '2.1': {
      context.response.status = 200;
      const exportVault = new Vault();
      exportVault.loadSync(newManifest.id, structuredClone(reconstructed));
      const manifestJson = presentation2Properties(
        exportVault.toPresentation2({ id: newManifest.id, type: 'Manifest' }) as JsonObject,
        reconstructed
      );
      manifestJson['@context'] = manifestJson['@context'] || 'http://iiif.io/api/presentation/2/context.json';
      injectMadocIds(manifestJson, madocIdsByResourceId);
      context.response.body = manifestJson;
      updateCache(manifestJson);
      return;
    }
    default:
      context.status = 404;
      return;
  }
}

type RootCollectionRow = {
  resource_id: number;
  resource_type: 'collection' | 'project';
  thumbnail?: string;
  key: string;
  value: string;
  language: string;
  source: string;
};

export const siteRootCollectionOptions: RouteMiddleware<{
  slug: string;
}> = async context => {
  setManifestCorsHeaders(context as unknown as Context);
  context.status = 204;
};

export const siteRootCollection: RouteMiddleware<{
  slug: string;
}> = async context => {
  const siteSlug = context.params.slug;
  const userId = context.state.jwt ? context.state.jwt.user.id : undefined;
  const isAdmin = context.state.jwt ? context.state.jwt.scope.indexOf('site.admin') !== -1 : false;
  const site =
    context.state.site ||
    (siteSlug ? await context.siteManager.getCachedSiteIdBySlug(siteSlug, userId, isAdmin) : undefined);

  if (!site) {
    throw new NotFound('Site not found');
  }

  const siteId = site.id;
  const baseUrl = `${gatewayHost}/s/${siteSlug}`;

  const cacheKey = `root-collection-${siteSlug}`;
  const cached = cache.get(cacheKey);
  const noCacheHeader = (context.get('Cache-Control') || '').toLowerCase();

  setManifestCorsHeaders(context as unknown as Context);

  if (cached && !noCacheHeader.includes('no-cache')) {
    context.set('Cache-Control', 'public, max-age=3600');
    context.set('X-Cache', 'HIT');
    context.response.body = cached;
    return;
  }

  // Query all published collections (non-flat, top-level style)
  const collectionsQuery = sql<{ resource_id: number; resource_type: 'collection'; thumbnail: string | null }>`
    select
      cidr.resource_id as resource_id,
      'collection'::text as resource_type,
      coalesce(
        ir.default_thumbnail,
        ir.placeholder_image,
        manifest_thumbnail(${siteId}, collection_manifest.item_id)
      ) as thumbnail
    from iiif_derived_resource cidr
    left join iiif_resource ir on cidr.resource_id = ir.id
    left join lateral (
      select im.item_id
      from iiif_derived_resource_items im
      left join iiif_resource mir on mir.id = im.item_id
      where im.resource_id = cidr.resource_id
        and im.site_id = ${siteId}
        and mir.type = 'manifest'
      order by im.item_index
      limit 1
    ) collection_manifest on true
    where cidr.resource_type = 'collection'
      and cidr.site_id = ${siteId}
      and cidr.flat = false
      and cidr.published = true
    order by cidr.resource_id desc
  `;

  // Query all published projects
  const projectsQuery = sql<{ resource_id: number; resource_type: 'project'; thumbnail: string | null }>`
    select
      iiif_project.collection_id as resource_id,
      'project'::text as resource_type,
      coalesce(
        ir.default_thumbnail,
        ir.placeholder_image,
        manifest_thumbnail(${siteId}, project_manifest.item_id)
      ) as thumbnail
    from iiif_project
    left join iiif_resource ir on iiif_project.collection_id = ir.id
    left join lateral (
      select im.item_id
      from iiif_derived_resource_items im
      left join iiif_resource mir on mir.id = im.item_id
      where im.resource_id = iiif_project.collection_id
        and im.site_id = ${siteId}
        and mir.type = 'manifest'
      order by im.item_index
      limit 1
    ) project_manifest on true
    where iiif_project.site_id = ${siteId}
      and (iiif_project.status = 1 or iiif_project.status = 2)
    order by iiif_project.id desc
  `;

  // Get collections with metadata
  const collectionRows = await context.connection.any(
    getMetadata<{ resource_id: number; resource_type: 'collection'; thumbnail: string | null }, RootCollectionRow>(
      collectionsQuery,
      siteId,
      ['label', 'summary']
    )
  );

  // Get projects with metadata (using project's collection_id for metadata)
  const projectRows = await context.connection.any(
    getMetadata<{ resource_id: number; resource_type: 'project'; thumbnail: string | null }, RootCollectionRow>(
      projectsQuery,
      siteId,
      ['label', 'summary']
    )
  );

  // Map metadata for collections
  const collections = mapMetadata<{ label?: any; summary?: any }, RootCollectionRow>(collectionRows, row => ({
    id: row.resource_id,
    type: 'collection' as const,
    thumbnail: row.thumbnail,
  }));

  // Map metadata for projects
  const projects = mapMetadata<{ label?: any; summary?: any }, RootCollectionRow>(projectRows, row => ({
    id: row.resource_id,
    type: 'project' as const,
    thumbnail: row.thumbnail,
  }));

  // Build the root collection using IIIFBuilder
  const vault = new Vault();
  const builder = new IIIFBuilder(vault as any);
  const madocIdsByResourceId = new Map<string, number>();

  const rootCollectionId = `${baseUrl}/madoc/api/collections/root`;

  const rootCollection = builder.createCollection(rootCollectionId, collection => {
    collection.setLabel({ en: [site.title || 'Root Collection'] });
    collection.setSummary({ en: [site.summary || 'All collections and projects on this site'] });

    // Add collections as items
    for (const coll of collections) {
      const collectionItemId = `${baseUrl}/madoc/api/collections/${coll.id}/export/3.0`;
      madocIdsByResourceId.set(collectionItemId, coll.id);

      collection.createCollection(collectionItemId, item => {
        if (coll.label) {
          item.setLabel(coll.label);
        }
        if (coll.summary) {
          item.setSummary(coll.summary);
        }
        if (coll.thumbnail) {
          item.addThumbnail({
            id: coll.thumbnail,
            type: 'Image',
            format: 'image/jpeg',
          });
        }
      });
    }

    // Add projects as collections (since projects have collection_ids)
    for (const proj of projects) {
      const projectCollectionId = `${baseUrl}/madoc/api/collections/${proj.id}/export/3.0`;
      madocIdsByResourceId.set(projectCollectionId, proj.id);

      collection.createCollection(projectCollectionId, item => {
        if (proj.label) {
          item.setLabel(proj.label);
        }
        if (proj.summary) {
          item.setSummary(proj.summary);
        }
        if (proj.thumbnail) {
          item.addThumbnail({
            id: proj.thumbnail,
            type: 'Image',
            format: 'image/jpeg',
          });
        }
      });
    }
  });

  context.response.status = 200;
  const collectionJson: any = builder.toPresentation3({ id: rootCollection.id, type: 'Collection' });
  collectionJson['@context'] = 'http://iiif.io/api/presentation/3/context.json';
  injectMadocIds(collectionJson, madocIdsByResourceId);

  cache.put(cacheKey, collectionJson, 60 * 60 * 24);
  context.set('Cache-Control', 'public, max-age=3600');
  context.response.body = collectionJson;
};
