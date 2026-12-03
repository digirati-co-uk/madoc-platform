import { SETTINGS_PAGES, type SettingsPageDefinition } from './settings-model';

export function settingsChildLinks(page: SettingsPageDefinition) {
  return page.groups.flatMap(group => (group.links || []).filter(link => link.menuLabel));
}

const allSettingsChildLinks = SETTINGS_PAGES.flatMap(settingsChildLinks);

// Keep the shared specialist destinations in the same order as hosted Madoc.
const hostedSettingsChildPaths = [
  '/system/themes',
  '/configure/site/metadata',
  '/configure/site/terms',
  '/site/annotation-styles',
  '/system/activity-streams',
  '/enrichment/search-indexing',
  '/enrichment/typesense-playground',
];

export const siteSettingsChildLinks = [
  ...hostedSettingsChildPaths.flatMap(path => allSettingsChildLinks.filter(link => link.href === path)),
  ...allSettingsChildLinks.filter(link => !hostedSettingsChildPaths.includes(link.href)),
];

export function isSettingsChildPath(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`);
}

export function isSettingsChildPage(path: string) {
  return siteSettingsChildLinks.some(link => isSettingsChildPath(path, link.href));
}
