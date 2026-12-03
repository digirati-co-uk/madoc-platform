import type { ProjectConfiguration } from '../types/schemas/project-configuration';
import type { ConfigResponse } from '../types/schemas/config-response';
import { mergeProjectConfiguration } from './merge-project-configuration';

type RecordLookup = (context: string[]) => Promise<ConfigResponse<Partial<ProjectConfiguration>>>;

export async function configurationLayers(lookup: RecordLookup, scope: string[], defaults?: ProjectConfiguration) {
  const scopes = scope.map((_, index) => scope.slice(0, index + 1));
  // For a project collection, Configurator prefers the exact scope, then the
  // site-level collection. That collection overrides the project's baseline.
  if (scope.length === 3) scopes.splice(2, 0, [scope[0], scope[2]]);
  const results = await Promise.all(scopes.map(keys => lookup(keys)));
  const global = results[0]?.config.find(record => record?.scope.length === 1 && record.scope[0] === 'global');
  const layers = results.map(({ config }, index) => {
    const keys = scopes[index];
    return config.find(record => record?.scope.length === keys.length && keys.every(key => record.scope.includes(key)));
  });
  const exact = layers.at(-1);
  const inherited = layers
    .slice(0, -1)
    .reduce(
      (config, layer) => mergeProjectConfiguration(config, layer?.config_object),
      mergeProjectConfiguration(defaults || {}, global?.config_object)
    );
  const overrides = exact?.config_object || {};
  const effective = mergeProjectConfiguration(inherited, overrides);
  return {
    exact,
    inherited,
    overrides,
    effective,
    layers,
    global,
  };
}
