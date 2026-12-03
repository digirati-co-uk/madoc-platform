import { sortSiteBlocks } from '../../../../src/frontend/shared/page-blocks/sort-site-blocks';
import { resolveDisplayLocale } from '../../../../src/middleware/i18n/resolve-display-locale';
import { SiteBlock } from '../../../../src/types/schemas/site-page';

function block(id: number, i18n?: SiteBlock['i18n']): SiteBlock {
  return { id, name: `Heading ${id}`, order: id, type: 'heading-1', static_data: {}, lazy: false, i18n };
}

test('keeps existing and newly added untagged blocks alongside the configured-language block', () => {
  const existingUntagged = block(1);
  const defaultBlock = block(2, { languages: ['en'], sortKey: 'introduction', fallback: true });
  const newUntagged = block(3);
  const newDutch = block(4, { languages: ['nl'], sortKey: 'introduction' });
  const newStandaloneDutch = block(5, { languages: ['nl'], sortKey: 'separate' });
  const blocks = [existingUntagged, defaultBlock, newUntagged, newDutch, newStandaloneDutch];
  const nl = resolveDisplayLocale({ defaultLanguage: 'en', displayLanguages: ['nl'] }, 'en');

  expect(sortSiteBlocks(blocks, nl)).toEqual([existingUntagged, newUntagged, newDutch, newStandaloneDutch]);
  expect(sortSiteBlocks(blocks, nl, false)).toEqual(blocks);
});

test('renders the default block if no grouped block matches the enabled language', () => {
  const defaultBlock = block(1, { languages: [], sortKey: 'intro', fallback: true });
  const dutch = block(2, { languages: ['nl'], sortKey: 'intro' });
  const blocks = [defaultBlock, dutch];
  const config = { defaultLanguage: 'en', displayLanguages: ['en', 'nl'] };

  expect(sortSiteBlocks(blocks, resolveDisplayLocale(config))).toEqual([defaultBlock]);
  expect(sortSiteBlocks(blocks, resolveDisplayLocale(config, 'nl'))).toEqual([dutch]);
});
