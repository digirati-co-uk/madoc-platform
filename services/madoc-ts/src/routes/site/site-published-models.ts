import { getTabularAnnotationSelectors } from '../../utility/tabular-annotation-selectors';
import { sql } from 'slonik';
import { CAPTURE_MODEL_LIST_PAGE_SIZE } from '../../capture-model-server/types';
import { getProject } from '../../database/queries/project-queries';
import { getEffectiveDocument } from '../../frontend/shared/capture-models/helpers/get-effective-document';
import { serialiseCaptureModel } from '../../frontend/shared/capture-models/helpers/serialise-capture-model';
import { RouteMiddleware } from '../../types/route-middleware';
import { castBool } from '../../utility/cast-bool';
import { NotFound } from '../../utility/errors/not-found';
import { RequestError } from '../../utility/errors/request-error';
import {
  captureModelFieldToOpenAnnotation,
  captureModelFieldToW3CAnnotation,
} from '../../utility/model-annotation-helpers';
import { parseProjectId } from '../../utility/parse-project-id';
import { gatewayHost } from '../../gateway/api.server';
import type { CaptureModel } from '../../frontend/shared/capture-models/types/capture-model';
import type { CaptureModelSnippet } from '../../types/schemas/capture-model-snippet';
import { getCanvasImage, getImageRegionUrl } from '../../utility/iiif-image-region';
import { visitCaptureModelAnnotations } from '../../utility/visit-capture-model-annotations';

export type SitePublishedModelsQuery = {
  format?:
    | 'capture-model'
    | 'capture-model-with-pages'
    | 'capture-model-with-pages-resolved'
    | 'open-annotation'
    | 'w3c-annotation'
    | 'json'
    | 'w3c-annotation-pages';
  project_id?: string | number;
  model_id?: string;
  selectors?: boolean;
  include_unlocated?: boolean;
  include_image_regions?: boolean;
  derived_from?: string;
  version?: 'source' | '3.0' | '2.1';
  reviews?: boolean;
  m?: string;
};

export const sitePublishedModels: RouteMiddleware<{ slug: string; id: string }> = async context => {
  const { site, siteApi, jwt } = context.state;
  const {
    derived_from,
    format,
    model_id,
    version = 'source',
    m: manifestId,
  } = context.query as SitePublishedModelsQuery;
  const selectors = castBool(context.query.selectors);
  const includeImageRegions = format === 'w3c-annotation' && castBool(context.query.include_image_regions);

  const isAdmin = !!jwt?.scope.includes('site.admin');

  if (version !== 'source' && !manifestId) {
    throw new RequestError('Cannot request models with version and no manifest ID');
  }

  // Formats:
  // - Models (default)
  // - W3C Annotation
  // - JSON
  // - Open Annotation

  const projectId = context.query.project_id;
  if (projectId !== undefined && typeof projectId !== 'string') throw new RequestError('Invalid project ID');
  const parsedId = projectId ? parseProjectId(projectId) : null;
  if (parsedId && !parsedId.projectId && !parsedId.projectSlug) throw new RequestError('Invalid project ID');
  const project = parsedId ? await context.connection.maybeOne(getProject(parsedId, site.id)) : null;
  if (parsedId && !project) throw new NotFound('Project not found');
  const derivedFrom = project ? project.capture_model_id : derived_from;

  const modelTarget = `urn:madoc:canvas:${context.params.id}`;
  const models: Pick<CaptureModelSnippet, 'id' | 'label'>[] = [];
  if (model_id && format !== 'w3c-annotation-pages') {
    models.push({ id: model_id, label: '' });
  } else if (!project || derivedFrom) {
    for (let page = 1; ; page++) {
      const batch = await siteApi.getAllCaptureModels({
        target_id: modelTarget,
        target_type: 'Canvas',
        derived_from: derivedFrom,
        all_derivatives: true,
        page,
        _all: isAdmin || undefined,
      });
      models.push(...batch);
      if (isAdmin || batch.length < CAPTURE_MODEL_LIST_PAGE_SIZE) break;
    }
  }

  const resp = await context.connection.maybeOne(sql<{
    id: number;
    source: string;
    width: number | null;
    height: number | null;
    items_json: unknown;
  }>`
    select ir.id, ir.source, ir.width, ir.height,
      ${includeImageRegions ? sql`ir.items_json` : sql`null`} as items_json
    from iiif_resource ir
    join iiif_derived_resource dr on dr.resource_id = ir.id
    where ir.id = ${Number(context.params.id)} and dr.site_id = ${site.id} and dr.resource_type = 'canvas'
  `);
  if (!resp) throw new NotFound('Canvas not found');

  const projectModels = await context.connection.any(sql<{
    id: number;
    capture_model_id: string;
    template_name: string | null;
    template_config: unknown;
  }>`
    select id, capture_model_id, template_name, template_config from iiif_project where site_id = ${site.id}
  `);

  const annotationPageId = (modelId?: string) => {
    const params = new URLSearchParams({ format: 'w3c-annotation' });
    if (project) params.set('project_id', String(project.id));
    if (modelId) params.set('model_id', modelId);
    if (selectors) params.set('selectors', 'true');
    if (includeImageRegions) params.set('include_image_regions', 'true');
    if (castBool(context.query.include_unlocated)) params.set('include_unlocated', 'true');
    if (isAdmin && castBool(context.query.reviews)) params.set('reviews', 'true');
    return `${gatewayHost}${context.path}?${params}`;
  };
  const annotationPages = [];

  if (
    format === 'w3c-annotation-pages' ||
    format === 'capture-model-with-pages' ||
    format === 'capture-model-with-pages-resolved'
  ) {
    annotationPages.push(
      ...models.map(model => {
        return {
          id: annotationPageId(model.id),
          label: model.label,
          type: 'AnnotationPage',
        };
      })
    );

    if (format === 'w3c-annotation-pages') {
      context.response.body = {
        pages: annotationPages,
      };
      return;
    }
  }

  const published = isAdmin ? !castBool(context.query.reviews) : true;

  // Development API tracing must not override the publication filter.
  const resolvedModels: CaptureModel[] = [];
  for (const model of models) {
    const resolved = await siteApi.getCaptureModel(model.id, { published, debug: false });
    const targets = Array.isArray(resolved.target) ? resolved.target : [resolved.target];
    if (
      model_id &&
      (!targets.some(target => target?.id === modelTarget) || (derivedFrom && resolved.derivedFrom !== derivedFrom))
    ) {
      throw new NotFound('Model not found');
    }
    resolvedModels.push(resolved);
  }

  const defaultOptions = {
    madocCanvasId: Number(context.params.id),
    gatewayHost,
    path: context.path,
    canvas: resp.source,
  };

  // Removed for compatibility
  // if (version === '3.0' || version === '2.1') {
  //   defaultOptions.canvas = `${gatewayHost}/s/${site.slug}/madoc/api/manifests/${manifestId}/export/${version}/c${resp.id}`;
  // }

  // Set cors.
  context.set('Access-Control-Allow-Origin', '*');

  switch (format) {
    case 'capture-model':
    case 'capture-model-with-pages':
    default: {
      for (const model of resolvedModels) {
        const found = projectModels.find(
          (m: { id: number; capture_model_id: string }) => m.capture_model_id === model.derivedFrom
        );
        if (found) {
          (model as any).projectId = found.id;
        }
      }

      // Just return the models as they are.
      context.response.body = {
        models: resolvedModels,
        pages: annotationPages.length ? annotationPages : undefined,
      };
      break;
    }
    case 'capture-model-with-pages-resolved':
    case 'open-annotation':
    case 'w3c-annotation': {
      const render =
        format === 'open-annotation' ? captureModelFieldToOpenAnnotation : captureModelFieldToW3CAnnotation;
      const annotations: (ReturnType<typeof render> & { 'madoc:imageRegionUrl'?: string })[] = [];
      const image = includeImageRegions
        ? getCanvasImage(resp.source, resp.width, resp.height, resp.items_json)
        : undefined;
      for (const model of resolvedModels) {
        const tabularSelectors = getTabularAnnotationSelectors(
          model,
          projectModels.find(projectModel => projectModel.capture_model_id === model.derivedFrom),
          resp
        );
        visitCaptureModelAnnotations(
          model.document,
          { tabularSelectors, selectorsOnly: selectors, includeUnlocated: castBool(context.query.include_unlocated) },
          (id, value, selector) => {
            const annotation = render(id, value, selector, defaultOptions);
            const url = getImageRegionUrl(image, selector);
            annotations.push(url ? { ...annotation, 'madoc:imageRegionUrl': url } : annotation);
          }
        );
      }

      const label = resolvedModels.length === 1 ? resolvedModels[0].document.label : undefined;
      const annotationPage = {
        '@context': ['http://iiif.io/api/presentation/3/context.json', { madoc: 'urn:madoc:' }],
        id: annotationPageId(model_id),
        ...(label ? { label: { none: [label] } } : {}),
        type: 'AnnotationPage',
        items: annotations,
      };

      if (format === 'open-annotation') {
        context.response.body = {
          '@context': 'http://iiif.io/api/presentation/3/context.json',
          '@id': `${gatewayHost}${context.path}?format=open-annotation`,
          '@type': 'sc:AnnotationList',
          resources: annotations,
        };
      } else {
        if (format === 'capture-model-with-pages-resolved') {
          context.response.body = {
            models: resolvedModels,
            pages: annotationPages.length ? annotationPages : undefined,
            annotations: annotationPage,
          };
          return;
        }

        // W3C annotation page.
        context.response.body = annotationPage;
      }

      return;
    }

    case 'json': {
      // return JSON.
      context.response.body = {
        models: resolvedModels.map(model => {
          const serialized = serialiseCaptureModel<Record<string, unknown>>(getEffectiveDocument(model.document), {
            addSelectors: true,
            normalisedValueLists: true,
          });
          const owner = projectModels.find(projectModel => projectModel.capture_model_id === model.derivedFrom);
          return { ...serialized, id: model.id, derivedFrom: model.derivedFrom, projectId: owner?.id };
        }),
      };
      return;
    }
  }
};
