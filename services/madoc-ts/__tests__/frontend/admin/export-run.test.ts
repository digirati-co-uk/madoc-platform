import {
  describeExportRun,
  getExportFailureReason,
  getExportRun,
  isExportRunActive,
  percentOf,
  sortExportTasks,
  visibleProjectExports,
} from '../../../src/frontend/admin/components/ProjectExportSnippet/export-run';
import { getScopeLabel, getScopeProblem } from '../../../src/frontend/admin/features/standard-export-scope/scope';

const run = (overrides: Partial<NonNullable<ReturnType<typeof getExportRun>>>) => ({
  phase: 'exporting' as const,
  completed: 0,
  total: 0,
  failed: 0,
  artifactReady: false,
  ...overrides,
});

describe('export run helpers', () => {
  test('percentOf clamps and tolerates a missing total', () => {
    expect(percentOf(5, 0)).toBe(0);
    expect(percentOf(5, 10)).toBe(50);
    expect(percentOf(20, 10)).toBe(100);
    expect(percentOf(-1, 10)).toBe(0);
  });

  test('getExportRun ignores legacy tasks and sanitises counts', () => {
    expect(getExportRun({ state: {} } as any)).toBeUndefined();
    expect(getExportRun({ state: { exportRun: { phase: 'nonsense' } } } as any)).toBeUndefined();
    expect(
      getExportRun({
        state: { exportRun: { phase: 'partial', completed: 'x', total: 4, failed: -2, artifactReady: 1 } },
      } as any)
    ).toEqual({ phase: 'partial', completed: 0, total: 4, failed: 0, artifactReady: true, retryOf: undefined });
  });

  test('only queued, exporting and packaging runs are active', () => {
    expect(isExportRunActive(run({ phase: 'queued' }))).toBe(true);
    expect(isExportRunActive(run({ phase: 'packaging' }))).toBe(true);
    expect(isExportRunActive(run({ phase: 'partial' }))).toBe(false);
    expect(isExportRunActive(run({ phase: 'failed' }))).toBe(false);
    expect(isExportRunActive(undefined)).toBe(false);
  });

  test('describeExportRun explains partial and failed outcomes', () => {
    expect(describeExportRun(run({ phase: 'partial', failed: 1 }))).toMatch(/1 item could not be exported/);
    expect(describeExportRun(run({ phase: 'partial', failed: 3 }))).toMatch(/3 items could not be exported/);
    expect(describeExportRun(run({ phase: 'failed' }))).toMatch(/retry/i);
    expect(describeExportRun(run({ phase: 'exporting', completed: 2, total: 8 }))).toMatch(/2 of 8/);
  });

  test('getExportFailureReason reads recorded errors only', () => {
    expect(getExportFailureReason({ state: { errorMessage: '  boom ' } } as any)).toBe('boom');
    expect(getExportFailureReason({ state: { error: 'bad' } } as any)).toBe('bad');
    expect(getExportFailureReason({ state: { error: '   ' } } as any)).toBeUndefined();
    expect(getExportFailureReason({ state: undefined } as any)).toBeUndefined();
  });

  test('sortExportTasks orders newest first without mutating', () => {
    const tasks = [
      { id: 'old', created_at: '2026-01-01T00:00:00Z' },
      { id: 'none' },
      { id: 'new', created_at: '2026-06-01T00:00:00Z' },
    ] as any[];
    expect(sortExportTasks(tasks).map(task => task.id)).toEqual(['new', 'old', 'none']);
    expect(tasks.map(task => task.id)).toEqual(['old', 'none', 'new']);
  });

  test('a queued retry hides its failed predecessor and preserves downloadable partial exports', () => {
    const tasks = [
      { id: 'old-failure', status: -1, state: { exportRun: run({ phase: 'failed' }) } },
      { id: 'partial', status: 3, state: { exportRun: run({ phase: 'partial', artifactReady: true }) } },
      { id: 'new-queued', status: 0, state: { exportRun: run({ phase: 'queued', retryOf: 'old-failure' }) } },
      { id: 'partial-retry', status: 0, state: { exportRun: run({ phase: 'queued', retryOf: 'partial' }) } },
      { id: 'unretried-failure', status: -1, state: { exportRun: run({ phase: 'failed' }) } },
    ] as Parameters<typeof visibleProjectExports>[0];
    expect(visibleProjectExports(tasks).map(task => task.id)).toEqual([
      'partial',
      'new-queued',
      'partial-retry',
      'unretried-failure',
    ]);
  });
});

describe('standard export scope', () => {
  test('incomplete scopes explain what is missing', () => {
    expect(getScopeProblem({ type: 'project' })).toBeUndefined();
    expect(getScopeProblem({ type: 'collection' })).toBe('Choose a collection to export.');
    expect(getScopeProblem({ type: 'manifests', manifests: [] })).toBe('Select at least one manifest to export.');
    expect(getScopeProblem({ type: 'manifests', manifests: [{ id: 1, label: { en: ['A'] } }] })).toBeUndefined();
  });

  test('labels name the chosen resource and fall back to ids', () => {
    expect(getScopeLabel(7, { type: 'project' })).toBe('Standard export of project 7');
    expect(getScopeLabel(7, { type: 'collection', collection: { id: 3, label: { en: ['Letters'] } } })).toBe(
      'Standard export of collection “Letters” (#3) in project 7'
    );
    expect(getScopeLabel(7, { type: 'manifests', manifests: [{ id: 9, label: {} }] })).toBe(
      'Standard export of manifest 9 in project 7'
    );
    expect(
      getScopeLabel(7, {
        type: 'manifests',
        manifests: [
          { id: 1, label: {} },
          { id: 2, label: {} },
        ],
      })
    ).toBe('Standard export of 2 manifests in project 7');
  });
});
