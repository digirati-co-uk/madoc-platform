/** @jest-environment node */
import type { ApiClient } from '../../../src/gateway/api';
import type { BaseTask } from '../../../src/gateway/tasks/base-task';
import type { CrowdsourcingReview } from '../../../src/gateway/tasks/crowdsourcing-review';
import { jobHandler, type CrowdsourcingTask } from '../../../src/gateway/tasks/crowdsourcing-task';
import { NotFound } from '../../../src/utility/errors/not-found';

function contribution(
  id: string,
  status: CrowdsourcingTask['status'],
  reviewTask: string | undefined = 'review'
): CrowdsourcingTask {
  return {
    id,
    status,
    name: id,
    type: 'crowdsourcing-task',
    parent_task: 'parent',
    subject: 'urn:madoc:canvas:1',
    parameters: [null, null, 'canvas'],
    state: { reviewTask, revisionId: id },
  };
}

function setup(...siblings: CrowdsourcingTask[]) {
  const rejected = contribution('rejected', -1);
  const review: CrowdsourcingReview = {
    id: 'review',
    name: 'Review',
    type: 'crowdsourcing-review',
    status: 1,
    status_text: 'accepted',
    subject: rejected.subject,
    parent_task: rejected.parent_task,
    parameters: ['rejected', 'canvas'],
    assignee: { id: 'urn:madoc:user:4' },
    state: {},
  };
  const parent: BaseTask = {
    id: 'parent',
    name: 'Canvas',
    type: 'crowdsourcing-canvas-task',
    subject: rejected.subject,
    status: 2,
    state: {},
  };
  const tasks: BaseTask[] = [rejected, review, parent, ...siblings];
  const getTask = jest.fn(async (id: string) => {
    const task = tasks.find(candidate => candidate.id === id);
    if (!task) throw new NotFound();
    return task;
  });
  const getTasks = jest.fn(async (_page: number, filter: { parent_task_id: string; type: string }) => ({
    tasks: tasks
      .filter(t => t.type === filter.type && t.parent_task === filter.parent_task_id)
      .map(({ delegated_task, ...task }) => task),
  }));
  const updateTask = jest.fn(async (id: string, changes: Partial<BaseTask>) => {
    Object.assign(await getTask(id), changes);
  });
  const api = { getTask, getTasks, updateTask, indexCanvas: jest.fn() } as unknown as ApiClient;
  return {
    rejected,
    review,
    parent,
    updateTask,
    run: (status: number, id = 'rejected') => jobHandler(`status.${status}`, id, api),
  };
}

test.each(['canvas', 'manifest'])(
  'closes an assigned review after its sole %s contribution is rejected',
  async type => {
    const fixture = setup();
    fixture.rejected.subject = fixture.review.subject = fixture.parent.subject = `urn:madoc:${type}:1`;
    fixture.parent.type = `crowdsourcing-${type}-task`;
    await fixture.run(-1);
    await fixture.run(-1);

    expect(fixture.updateTask).toHaveBeenCalledTimes(1);
    expect(fixture.review).toMatchObject({ status: -1, status_text: 'rejected', assignee: { id: 'urn:madoc:user:4' } });
  }
);

test.each([0, 1, 2, 4] as const)('keeps a shared review open for a linked contribution in status %i', async status => {
  const fixture = setup(contribution('sibling', status));
  await fixture.run(-1);

  expect(fixture.updateTask).not.toHaveBeenCalled();
});

test('keeps a legacy delegated contribution in review when its list entry has no reviewTask state', async () => {
  const sibling = contribution('sibling', 2);
  sibling.state.reviewTask = undefined;
  sibling.delegated_task = 'review';
  const fixture = setup(sibling);
  await fixture.run(-1);

  expect(fixture.updateTask).not.toHaveBeenCalled();
});

test('ignores contributions linked to other reviews and recovers the first contribution link from review parameters', async () => {
  const fixture = setup(contribution('unrelated', 2, 'other-review'));
  fixture.rejected.state.reviewTask = undefined;
  await fixture.run(-1);

  expect(fixture.updateTask).toHaveBeenCalledWith('review', { status: -1, status_text: 'rejected' });
});

test.each([-1, 3])('settles mixed outcomes when the last processed event has status %i', async status => {
  const fixture = setup(contribution('approved', 3), contribution('unrelated', 2, 'other-review'));
  await fixture.run(status, status === 3 ? 'approved' : 'rejected');

  expect(fixture.updateTask).toHaveBeenCalledWith('review', { status: 3, status_text: 'All reviews completed' });
});

test('a retry can close a review after a failed write', async () => {
  const fixture = setup();
  fixture.updateTask.mockRejectedValueOnce(new Error('Task service unavailable'));
  await expect(fixture.run(-1)).rejects.toThrow('Task service unavailable');
  await fixture.run(-1);

  expect(fixture.review.status).toBe(-1);
});

test('a stale submission event leaves a rejected review closed', async () => {
  const fixture = setup();
  await fixture.run(-1);
  await fixture.run(2);

  expect(fixture.review.status).toBe(-1);
  expect(fixture.updateTask).toHaveBeenCalledTimes(1);
});

test('resubmission reuses the review and a stale rejection event leaves it open', async () => {
  const fixture = setup();
  fixture.review.status = 4;
  fixture.rejected.status = 2;
  await fixture.run(2);
  await fixture.run(-1);

  expect(fixture.updateTask).toHaveBeenCalledTimes(1);
  expect(fixture.review.status).toBe(5);
});
