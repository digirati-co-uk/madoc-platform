import { getProject } from '../../database/queries/project-queries';
import { api } from '../../gateway/api.server';
import { RouteMiddleware } from '../../types/route-middleware';
import { ProjectConfiguration } from '../../types/schemas/project-configuration';
import { mergeProjectConfiguration } from '../../utility/merge-project-configuration';
import { NotFound } from '../../utility/errors/not-found';
import { RequestError } from '../../utility/errors/request-error';
import { parseEtag } from '../../utility/parse-etag';
import { parseProjectId } from '../../utility/parse-project-id';
import { userWithScope } from '../../utility/user-with-scope';

export const updateSiteConfiguration: RouteMiddleware<{}, Partial<ProjectConfiguration>> = async context => {
  const { id, siteId } = userWithScope(context, ['site.admin']);
  const collectionId = context.query.collection_id as string | undefined;
  const staticConfiguration = context.externalConfig.defaultSiteConfiguration;

  const site = await context.siteManager.getSiteById(siteId);

  const parsedId = context.query.project_id ? parseProjectId(context.query.project_id) : null;
  const project = parsedId ? await context.connection.maybeOne(getProject(parsedId, site.id)) : null;
  const projectId = project ? project.id : null;

  if (!site || !site.slug) {
    throw new NotFound('Site not found');
  }

  const configRequest: string[] = [`urn:madoc:site:${site.id}`];

  if (projectId) {
    // @todo possibly resolve project ID from slug?
    configRequest.push(`urn:madoc:project:${projectId}`);
  }

  if (collectionId) {
    configRequest.push(`urn:madoc:collection:${collectionId}`);
  }

  const userApi = api.asUser({ userId: id, siteId }, { siteSlug: site.slug });

  // POST body is the configuration.
  const configurationRequest = context.requestBody;
  const { reviewerPool } = configurationRequest;
  if (
    reviewerPool !== undefined &&
    (!Array.isArray(reviewerPool) ||
      reviewerPool.some(id => !Number.isSafeInteger(id) || id <= 0) ||
      new Set(reviewerPool).size !== reviewerPool.length)
  ) {
    throw new RequestError('The reviewer pool must contain distinct user IDs');
  }

  //  - Make query to the config service
  const rawConfigurationObject = await userApi.getConfiguration<ProjectConfiguration>('madoc', configRequest);

  const oldConfiguration = rawConfigurationObject.config[0];

  const newConfiguration = mergeProjectConfiguration(
    mergeProjectConfiguration(staticConfiguration, oldConfiguration ? oldConfiguration.config_object : {}),
    configurationRequest
  );

  // Is it the same context?
  const isEqual =
    oldConfiguration &&
    oldConfiguration.scope &&
    oldConfiguration.scope.length === configRequest.length &&
    oldConfiguration.scope.every(val => configRequest.includes(val));

  if (isEqual && oldConfiguration && oldConfiguration.id) {
    const rawConfiguration = await userApi.getSingleConfigurationRaw(oldConfiguration.id);
    const etagHeader = rawConfiguration.headers.get('etag');
    const etag = etagHeader ? parseEtag(etagHeader.toString()) : undefined;

    if (etag) {
      //  - If it exists, then grab the UUID and update that resource
      await userApi.replaceConfiguration(oldConfiguration.id, etag, newConfiguration);
    } else {
      throw new Error(`Could not save configuration ${oldConfiguration.id}: missing ETag`);
    }
  } else {
    //  - If it does not exist, then POST the new configuration.
    await userApi.addConfiguration('madoc', configRequest, newConfiguration);
  }

  context.response.body = newConfiguration;
};
