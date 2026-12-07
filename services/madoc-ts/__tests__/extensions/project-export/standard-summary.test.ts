import { promises as fs } from 'fs';
import { join, relative } from 'path';
import type { DatabasePoolConnectionType } from 'slonik';
import { exportDirectory } from '../../../src/extensions/project-export/export-artifact';
import { writeStandardContributions } from '../../../src/extensions/project-export/standard-contributions';
import { buildStandardSummary, contributionSummaryPath } from '../../../src/extensions/project-export/standard-summary';
import type { ExportWork, ProjectExportRun } from '../../../src/repository/project-export-repository';
import fixture from './fixtures/standard-export-v1.json';

jest.mock('../../../src/extensions/project-export/export-artifact', () => ({
  ...jest.requireActual('../../../src/extensions/project-export/export-artifact'),
  exportDirectory: jest.requireActual('os').tmpdir(),
}));

describe('Standard export v1 summary', () => {
  let directory: string;
  const project = { id: 4, slug: 'drawing-example' };
  const files = new Map<string, string>();

  async function stage(path: string, data: object | string) {
    const destination = join(directory, String(files.size));
    await fs.writeFile(destination, typeof data === 'string' ? data : JSON.stringify(data));
    files.set(path, relative(exportDirectory, destination));
  }

  const repository = {
    filePath: async (_run: string, path: string) => files.get(path),
    manifestSummaryFiles: async (_run: string, after: number) =>
      after >= 25 ? [] : [{ id: 25, disk_path: files.get('manifests/25/api.json')! }],
  };

  beforeEach(async () => {
    files.clear();
    directory = await fs.mkdtemp(join(exportDirectory, 'madoc-summary-'));
    await stage('project-metadata.json', fixture['project-metadata.json']);
    await stage('manifests/25/api.json', fixture['manifests/25/api.json']);
    await stage('manifests/25/api/42.json', fixture['manifests/25/api/42.json']);
  });

  afterEach(async () => {
    await fs.rm(directory, { recursive: true, force: true });
  });

  test('builds the contract preview from staged files, including a CSV inherited from an older run', async () => {
    await stage('project-data/contributions.csv', fixture['project-data/contributions.csv']);
    const summary = await buildStandardSummary(repository, 'run-4', project);
    expect(summary).toEqual(fixture['export-summary.json']);
  });

  test('distinguishes unavailable contribution statistics from zero contributions', async () => {
    const without = await buildStandardSummary(repository, 'run-4', project);
    expect(without.contributions).toBeNull();
    expect(without.manifests[0]?.contributed_canvases).toBeNull();

    await stage('project-data/contributions.csv', fixture['project-data/contributions.csv'].split('\n')[0] + '\n');
    const empty = await buildStandardSummary(repository, 'run-4', project);
    expect(empty.contributions).toEqual({ values: 0, submissions: 0, canvases: 0, fields: [], samples: [] });
    expect(empty.manifests[0]?.contributed_canvases).toBe(0);
  });

  test('accumulates published rows as they stream and uses the sidecar without parsing the CSV again', async () => {
    const approved = { id: 'revision-42', status: 'accepted' };
    const model = {
      id: 'model-42',
      manifest_id: 25,
      canvas_id: 42,
      approved: [approved],
      document_data: {
        id: 'document-42',
        properties: {
          captions: [
            { id: 'caption-42', value: 'A bridge', revision: approved.id },
            { id: 'caption-43', value: 'An arch', revision: approved.id },
            { id: 'caption-44', value: 'Unapproved', revision: 'pending' },
          ],
        },
      },
    };
    const run = { id: relative(exportDirectory, directory), site_id: 1, project_id: 4 } as ProjectExportRun;
    const work = { id: 1 } as ExportWork;
    const db = { any: jest.fn().mockResolvedValueOnce([model]).mockResolvedValueOnce([]) };
    const csv = await writeStandardContributions(db as unknown as DatabasePoolConnectionType, run, work);
    const path = join(exportDirectory, csv.disk_path);
    expect(await fs.readFile(path, 'utf8')).not.toContain('Unapproved');
    expect(JSON.parse(await fs.readFile(contributionSummaryPath(path), 'utf8'))).toMatchObject({ values: 2 });
    await fs.writeFile(path, 'A CSV reread would produce zero rows');
    files.set(csv.path, csv.disk_path);

    const summary = await buildStandardSummary(repository, run.id, project);
    expect(summary.contributions).toEqual({
      ...fixture['export-summary.json'].contributions,
      values: 2,
      fields: [{ key: 'captions', count: 2 }],
    });
  });
});
