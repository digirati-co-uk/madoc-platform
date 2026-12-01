import { SETTINGS_PAGES, type SettingsPageDefinition } from './settings-model';

export function settingsChildLinks(page: SettingsPageDefinition) {
  return page.groups.flatMap(group => (group.links || []).filter(link => link.menuLabel));
}

export function isSettingsChildPath(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`);
}

export function isSettingsChildPage(path: string) {
  return SETTINGS_PAGES.some(page => settingsChildLinks(page).some(link => isSettingsChildPath(path, link.href)));
}
