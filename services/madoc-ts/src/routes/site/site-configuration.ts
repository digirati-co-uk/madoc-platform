import { getProject } from '../../database/queries/project-queries';
import { RouteMiddleware } from '../../types/route-middleware';
import { castBool } from '../../utility/cast-bool';
import { configurationLayers } from '../../utility/configuration-layers';
import { parseProjectId } from '../../utility/parse-project-id';

export type SiteConfigurationQuery = {
  project_id?: string | number;
  collection_id?: number;
  show_source?: string | boolean;
};

export const siteConfiguration: RouteMiddleware<{ slug: string }> = async context => {
  const collectionId = context.query.collection_id;
  const { site, siteApi } = context.state;

  const parsedId =
    typeof context.query.project_id === 'string' && context.query.project_id
      ? parseProjectId(context.query.project_id)
      : null;
  const project = parsedId ? await context.connection.one(getProject(parsedId, site.id)) : null;
  const projectId = project ? project.id : null;
  const showSource = castBool(context.query.show_source || '');

  const staticConfiguration = context.externalConfig.defaultSiteConfiguration;

  if (site.is_public) {
    // @todo Try serving cached response.
  }

  const configRequest: string[] = [`urn:madoc:site:${site.id}`];

  if (projectId) {
    // @todo possibly resolve project ID from slug?
    configRequest.push(`urn:madoc:project:${projectId}`);
  }
  if (collectionId) {
    configRequest.push(`urn:madoc:collection:${collectionId}`);
  }

  const { effective: resolvedConfig, layers } = await configurationLayers(
    keys => siteApi.getConfiguration('madoc', keys),
    configRequest,
    staticConfiguration
  );

  if (showSource) {
    // Better merging, to show which values are coming from where.
    const sources: Record<'staticConfig' | 'siteConfig', Array<{ property: string; original: any; override: any }>> = {
      staticConfig: [],
      siteConfig: [],
    };

    if (configRequest.length > 1) {
      const siteConfig = layers[0];
      const resolvedValues: Record<string, unknown> = { ...resolvedConfig };
      if (siteConfig) {
        // Need to diff the config.
        const siteConfigObject: Record<string, unknown> = { ...siteConfig.config_object };
        for (const key of Object.keys(siteConfigObject)) {
          const value = siteConfigObject[key];
          if (JSON.stringify(value) !== JSON.stringify(resolvedValues[key])) {
            sources.siteConfig.push({ property: key, original: resolvedValues[key], override: value });
          }
        }
      }

      // Same thing for staticConfig.
      for (const [key, value] of Object.entries(staticConfiguration)) {
        if (
          JSON.stringify(value) !== JSON.stringify(resolvedValues[key]) &&
          !sources.siteConfig.find(s => s.property === key)
        ) {
          sources.staticConfig.push({ property: key, original: resolvedValues[key], override: value });
        }
      }
    }

    resolvedConfig._source = sources;
  }

  context.response.body = resolvedConfig;
  context.response.status = 200;
};
