import { standardExportLinks } from '../../../src/extensions/project-export/standard-links';

test('links a Standard export to its site, project, and live IIIF resources', () => {
  const links = standardExportLinks('https://madoc.example/', 'automated', 'reading-room');
  expect(links?.siteUrl).toBe('https://madoc.example/s/automated');
  expect(links?.projectUrl).toBe(`${links?.siteUrl}/projects/reading-room`);
  expect(links?.collectionUrl(134043)).toBe(`${links?.siteUrl}/madoc/api/collections/134043/export/3.0`);
  expect(links?.manifestUrl(134044)).toBe(`${links?.projectUrl}/manifests/134044`);
  expect(links?.manifestIIIFUrl(134044)).toBe(
    `${links?.siteUrl}/madoc/api/projects/reading-room/export/manifest/134044/3.0`
  );
});

test('omits URLs when the source site is unknown', () => {
  expect(standardExportLinks('https://madoc.example', undefined, 'reading-room')).toBeUndefined();
});
