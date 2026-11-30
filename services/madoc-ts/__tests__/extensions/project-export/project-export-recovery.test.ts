import { processExportWork } from '../../../src/extensions/project-export/project-export-runner';
import { standardExportPlan } from '../../../src/extensions/project-export/standard-plan';
import type { ExportWork, ProjectExportRun } from '../../../src/repository/project-export-repository';
import { ApiError } from '../../../src/utility/errors/api-error';

const subject = { type: 'project' as const, id: 4 };
const exportPlan = standardExportPlan(false);
const run: ProjectExportRun = {
  id: 'test-run',
  site_id: 1,
  project_id: subject.id,
  user_id: 2,
  task_id: 'test-task',
  started_at: null,
  finished_at: null,
  staging_released_at: null,
  retry_of: null,
  inventory_ready: true,
  request: { context: subject, subject, subjectExports: exportPlan.project, exportPlan, output: { type: 'none' } },
};
const canvas: ExportWork = {
  id: 16,
  subject_id: 6,
  subject_type: 'canvas',
  parent_id: 5,
  format_index: 0,
  item_index: 0,
};

describe('project export item recovery', () => {
  const repository = { success: jest.fn(), fail: jest.fn() };
  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  test('one failed canvas renderer records a safe error while a sibling output is committed', async () => {
    const missing = Object.assign(new Error('private path'), { status: 404 });
    const failed = await processExportWork(run, canvas, repository, jest.fn().mockRejectedValue(missing));
    const files = [{ path: 'model.json', disk_path: 'staged' }];
    const sibling = { ...canvas, id: canvas.id + 1, format_index: 1 };
    const succeeded = await processExportWork(run, sibling, repository, jest.fn().mockResolvedValue(files));

    expect([failed, succeeded]).toEqual(['failed', 'succeeded']);
    expect(repository.fail).toHaveBeenCalledWith(run.id, canvas.id, {
      subject: { type: 'canvas', id: canvas.subject_id },
      parent_id: canvas.parent_id,
      format: 'canvas-api-export',
      stage: 'render',
      code: 'resource_missing',
      attempts: 1,
      message: 'Madoc could not find this resource.',
    });
    expect(repository.success).toHaveBeenCalledWith(run.id, sibling.id, files);
  });

  test('a transient API error can recover after one retry', async () => {
    const render = jest
      .fn()
      .mockRejectedValueOnce(new ApiError('Busy', { status: 503 }))
      .mockResolvedValueOnce([]);
    await expect(processExportWork(run, canvas, repository, render)).resolves.toBe('empty');
    expect(render).toHaveBeenCalledTimes(2);
    expect(repository.fail).not.toHaveBeenCalled();
  });

  test('storage failure aborts the run while leaving the item pending', async () => {
    const failure = Object.assign(new Error('No space left'), { code: 'ENOSPC' });
    await expect(processExportWork(run, canvas, repository, jest.fn().mockRejectedValue(failure))).rejects.toBe(
      failure
    );
    expect(repository.success).not.toHaveBeenCalled();
    expect(repository.fail).not.toHaveBeenCalled();
  });

  test('plugin follow-up work is checkpointed with its successful parent', async () => {
    const manifest = { type: 'manifest' as const, id: 5 };
    await expect(
      processExportWork(run, canvas, repository, async subExport => {
        subExport('manifest-api-export', manifest, {});
        return [];
      })
    ).resolves.toBe('empty');
    expect(repository.success).toHaveBeenCalledWith(
      run.id,
      canvas.id,
      [],
      [{ format: 'manifest-api-export', config: {}, subject: manifest, parentType: 'canvas' }],
      canvas.subject_id
    );
  });
});
