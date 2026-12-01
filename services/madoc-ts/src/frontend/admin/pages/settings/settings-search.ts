import { getSettingsInfo, groupInfoKey } from './settings-info';
import type { SettingsPageDefinition } from './settings-model';

export interface SettingsSearchEntry {
  kind: 'page' | 'group' | 'field' | 'link';
  label: string;
  pageId: string;
  pageTitle: string;
  groupId?: string;
  href?: string;
  groupTitle?: string;
  /** Anchor within the page, without the leading #. */
  anchor?: string;
  /** Lower-cased text that is matched but not shown. */
  body: string;
}

export interface SettingsSearchResult extends SettingsSearchEntry {
  score: number;
}

export const settingsFieldAnchor = (fieldId: string) => `field-${fieldId}`;

export function buildSettingsSearchIndex(
  pages: SettingsPageDefinition[],
  translate: (text: string) => string = text => text,
  isGlobalAdmin = false
): SettingsSearchEntry[] {
  const entries: SettingsSearchEntry[] = [];

  for (const page of pages) {
    entries.push({
      kind: 'page',
      label: translate(page.title),
      pageId: page.id,
      pageTitle: translate(page.title),
      body: translate(page.description).toLowerCase(),
    });

    for (const group of page.groups) {
      const base = {
        pageId: page.id,
        pageTitle: translate(page.title),
        groupId: group.id,
        groupTitle: translate(group.title),
      };
      entries.push({
        ...base,
        kind: 'group',
        label: translate(group.title),
        anchor: group.id,
        body: `${translate(group.description || '')} ${translate(getSettingsInfo(groupInfoKey(group.id))?.overview || '')}`.toLowerCase(),
      });

      for (const field of group.fields || []) {
        entries.push({
          ...base,
          kind: 'field',
          label: translate(field.label),
          anchor: settingsFieldAnchor(field.id),
          body: `${translate(field.help || '')} ${translate(getSettingsInfo(field.id)?.overview || '')}`.toLowerCase(),
        });
      }

      for (const link of group.links || []) {
        if (link.globalAdminOnly && !isGlobalAdmin) continue;
        entries.push({
          ...base,
          kind: 'link',
          href: link.href,
          label: translate(link.label),
          anchor: group.id,
          body: translate(link.description || '').toLowerCase(),
        });
      }
    }
  }

  return entries;
}

const KIND_WEIGHT: Record<SettingsSearchEntry['kind'], number> = { page: 4, group: 3, field: 2, link: 2 };

/** Every word must match somewhere. Matches in the label count most, then the group and page, then descriptions. */
export function searchSettings(index: SettingsSearchEntry[], query: string, limit = 12): SettingsSearchResult[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];

  const results: SettingsSearchResult[] = [];
  for (const entry of index) {
    const label = entry.label.toLowerCase();
    const group = (entry.groupTitle || '').toLowerCase();
    const page = entry.pageTitle.toLowerCase();
    let score = 0;
    let matchedAll = true;

    for (const term of terms) {
      let termScore = 0;
      if (label.startsWith(term)) termScore = 10;
      else if (label.split(/[\s&-]+/).some(word => word.startsWith(term))) termScore = 8;
      else if (label.includes(term)) termScore = 6;
      else if (group.includes(term)) termScore = 4;
      else if (page.includes(term)) termScore = 3;
      else if (entry.body.includes(term)) termScore = 2;
      if (!termScore) {
        matchedAll = false;
        break;
      }
      score += termScore;
    }

    if (matchedAll) results.push({ ...entry, score: score + KIND_WEIGHT[entry.kind] });
  }

  return results.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label)).slice(0, limit);
}

export function settingsSearchHref(basePath: string, result: SettingsSearchEntry): string {
  return result.href || `${basePath}/${result.pageId}${result.anchor ? `#${result.anchor}` : ''}`;
}
