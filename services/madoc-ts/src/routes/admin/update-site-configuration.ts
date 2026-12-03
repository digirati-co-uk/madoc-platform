import { createHash } from 'crypto';
import { sql } from 'slonik';
import { isSettingLocked, omitLockedSettings } from '../../frontend/admin/utility/configuration-locks';
import { persistedProjectSetting } from '../../frontend/admin/pages/settings/project-settings-paths';
import { getProject } from '../../database/queries/project-queries';
import { api } from '../../gateway/api.server';
import type { RouteMiddleware } from '../../types/route-middleware';
import type { ProjectConfiguration } from '../../types/schemas/project-configuration';
import type { SettingsConfigurationUpdate } from '../../types/settings-configuration';
import { configurationLayers } from '../../utility/configuration-layers';
import { mergeProjectConfiguration } from '../../utility/merge-project-configuration';
import { ApiError } from '../../utility/errors/api-error';
import { ConflictError } from '../../utility/errors/conflict';
import { NotFound } from '../../utility/errors/not-found';
import { RequestError } from '../../utility/errors/request-error';
import { parseEtag } from '../../utility/parse-etag';
import { parseProjectId } from '../../utility/parse-project-id';
import { userWithScope } from '../../utility/user-with-scope';

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function removePath(object: Record<string, unknown>, [key, ...rest]: string[]) {
  if (!Object.hasOwn(object, key)) return;
  if (!rest.length) {
    delete object[key];
    return;
  }
  const child = object[key];
  if (isObject(child)) {
    removePath(child, rest);
    if (!Object.keys(child).length) delete object[key];
  }
}

function validPath(path: unknown): path is string {
  return (
    typeof path === 'string' &&
    path
      .split('.')
      .every(part => /^[a-zA-Z][a-zA-Z0-9_]*$/.test(part) && !['constructor', 'prototype', '__proto__'].includes(part))
  );
}

type Handler = RouteMiddleware<{}, Partial<ProjectConfiguration> | SettingsConfigurationUpdate>;

export const updateSiteConfiguration: Handler = async context => {
  const { id, siteId, siteUrn } = userWithScope(context, ['site.admin']);
  const { project_id, collection_id } = context.query;
  const defaults = context.externalConfig.defaultSiteConfiguration;
  const scope = [siteUrn];
  let templateName: string | null = null;
  if (project_id !== undefined) {
    const parsed = typeof project_id === 'string' && parseProjectId(project_id);
    const project =
      parsed &&
      (parsed.projectId || parsed.projectSlug) &&
      (await context.connection.maybeOne(getProject(parsed, siteId)));
    if (!project) throw new NotFound();
    scope.push(`urn:madoc:project:${project.id}`);
    templateName = project.template_name;
  }
  if (collection_id !== undefined) {
    const collectionId = typeof collection_id === 'string' ? Number(collection_id) : NaN;
    if (
      !Number.isSafeInteger(collectionId) ||
      collectionId <= 0 ||
      !(await context.connection.maybeOne(sql`select resource_id from iiif_derived_resource
        where resource_id = ${collectionId} and site_id = ${siteId} and resource_type = 'collection'`))
    ) {
      throw new NotFound();
    }
    scope.push(`urn:madoc:collection:${collectionId}`);
  }

  const userApi = api.asUser({ userId: id, siteId }, {}, true);
  context.disposableApis.push(userApi);
  const read = async () => {
    const current = await configurationLayers(keys => userApi.getConfiguration('madoc', keys), scope, defaults);
    const version = createHash('sha256')
      .update(JSON.stringify([scope, defaults, current.global, current.layers]))
      .digest('hex');
    return { ...current, version };
  };
  const snapshot = (current: Awaited<ReturnType<typeof read>>) => ({
    configuration: current.effective,
    inherited: current.inherited,
    overrides: current.overrides,
    version: current.version,
  });

  if (context.method === 'GET') {
    context.response.body = snapshot(await read());
    return;
  }

  const template = templateName ? userApi.projectTemplates.getDefinition(templateName, siteId) : undefined;
  const locks = template?.configuration?.immutable?.map(persistedProjectSetting) || [];
  const versioned = context.method === 'PATCH';
  const conflict = () => new ConflictError('Settings changed since this page was loaded. Refresh before saving.');
  context.response.body = await context.connection.transaction(async connection => {
    // Lock the site so a new layer or a parent edit cannot race another settings save.
    await connection.query(sql`select pg_advisory_xact_lock(1618, ${siteId})`);
    const current = await read();
    let set = context.requestBody as Partial<ProjectConfiguration>;
    let unset: string[] = [];
    if (versioned) {
      const expected = parseEtag(context.request.get('if-match'));
      if (!expected || !/^[a-f0-9]{64}$/.test(expected)) throw new RequestError('A configuration version is required.');
      if (expected !== current.version) throw conflict();
      const patch = context.requestBody as SettingsConfigurationUpdate;
      if (!isObject(patch?.set) || !Array.isArray(patch.unset) || !patch.unset.every(validPath)) {
        throw new RequestError('Invalid settings update.');
      }
      ({ set, unset } = patch);
      if (
        template?.configuration?.frozen ||
        JSON.stringify(omitLockedSettings(set, locks)) !== JSON.stringify(set) ||
        unset.some(path => isSettingLocked(path, locks) || locks.some(lock => lock.startsWith(`${path}.`)))
      ) {
        throw new RequestError('This setting is locked by the project template.');
      }
    }
    if (!isObject(set)) throw new RequestError('Invalid configuration.');
    const { reviewerPool } = set;
    if (
      reviewerPool !== undefined &&
      (!Array.isArray(reviewerPool) ||
        reviewerPool.some(id => !Number.isSafeInteger(id) || id <= 0) ||
        new Set(reviewerPool).size !== reviewerPool.length)
    ) {
      throw new RequestError('The reviewer pool must contain distinct user IDs');
    }
    const overrides = mergeProjectConfiguration(current.overrides, set);
    for (const path of unset) removePath(overrides, path.split('.'));

    try {
      if (current.exact?.id) {
        const raw = await userApi.getSingleConfigurationRaw(current.exact.id);
        const etag = parseEtag(raw.headers.get('etag') || '');
        if (!etag) throw conflict();
        const payload: { version_id?: number } = await raw.json();
        if (payload.version_id !== current.exact.version_id) throw conflict();
        await userApi.replaceConfiguration(current.exact.id, etag, overrides);
      } else {
        await userApi.addConfiguration('madoc', scope, overrides);
      }
    } catch (error) {
      if (error instanceof ApiError && [409, 412].includes(error.response?.status || 0)) throw conflict();
      throw error;
    }
    return versioned ? snapshot(await read()) : mergeProjectConfiguration(current.inherited, overrides);
  });
};
