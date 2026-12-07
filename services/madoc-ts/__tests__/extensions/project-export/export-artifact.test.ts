import AdmZip from 'adm-zip';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { publishExportArchive } from '../../../src/extensions/project-export/export-artifact';

// Use Node's loader for the ESM-only package, bypassing Jest's CommonJS transform.
jest.mock('zip-stream', () => process.getBuiltinModule('node:module')!.createRequire(__filename)('zip-stream'));

describe('project export archive', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await fs.mkdtemp(join(tmpdir(), 'madoc-export-test-'));
  });

  afterEach(async () => {
    await fs.rm(directory, { recursive: true, force: true });
  });

  test('publishes paths underneath the project folder with complete ZIP bytes', async () => {
    const source = join(directory, 'entry.json');
    const destination = join(directory, 'export.zip');
    await fs.writeFile(source, '{"id":1}');
    async function* entries() {
      yield { path: 'export-summary.json', disk_path: source };
      yield { path: 'manifests/1/api.json', disk_path: source };
      yield { path: 'project-metadata.json', disk_path: source };
    }

    await publishExportArchive(destination, entries(), 'project-slug', new Date('2026-11-30T00:00:00Z'));

    const zip = new AdmZip(destination);
    expect(zip.getEntries().map(entry => entry.entryName)).toEqual([
      'project-slug/export-summary.json',
      'project-slug/manifests/1/api.json',
      'project-slug/project-metadata.json',
    ]);
    expect(zip.readAsText('project-slug/project-metadata.json')).toBe('{"id":1}');
    expect(zip.test()).toBe(true);
  });

  test('keeps the published archive if packaging a replacement fails', async () => {
    const destination = join(directory, 'export.zip');
    await fs.writeFile(destination, 'original');
    async function* entries() {
      yield { path: 'project-metadata.json', disk_path: join(directory, 'missing.json') };
    }

    await expect(
      publishExportArchive(destination, entries(), 'project-slug', new Date('2026-11-30T00:00:00Z'))
    ).rejects.toThrow();
    expect(await fs.readFile(destination, 'utf8')).toBe('original');
    expect(await fs.readdir(directory)).toEqual(['export.zip']);
  });
});
