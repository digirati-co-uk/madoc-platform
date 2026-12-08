import { NotFoundError, sql } from 'slonik';
import { RouteMiddleware } from '../../types/route-middleware';
import { api } from '../../gateway/api.server';
import { optionalUserWithScope } from '../../utility/user-with-scope';
import { RequestError } from '../../utility/errors/request-error';
import type { CrowdsourcingReview } from '../../gateway/tasks/crowdsourcing-review';
import type { CrowdsourcingTask } from '../../gateway/tasks/crowdsourcing-task';
import { parseUrn } from '../../utility/parse-urn';
import { hasTabularFlaggedCells } from '../../utility/tabular-flags';
import { lockReviewParent } from '../../utility/lock-review-parent';

export const assignReview: RouteMiddleware<
  { id: string },
  {
    task_id: string;
  }
> = async context => {
  const { siteId } = optionalUserWithScope(context, ['site.admin']);
  const { id } = context.params;
  const task_id = context.requestBody?.task_id;
  if (!task_id) {
    throw new RequestError('Invalid task.');
  }
  const userApi = api.asUser({ siteId }, {}, true);
  context.disposableApis.push(userApi);
  const project = await userApi.getProject(id);
  const task = await userApi.getTask<CrowdsourcingReview>(task_id, { all: true, assignee: true });

  if (task.root_task !== project.task_id) {
    throw new RequestError('Task is not part of project');
  }

  if (task.type !== 'crowdsourcing-review') {
    throw new RequestError('Can only assign review tasks');
  }

  let hasFlaggedSubmissions = false;
  if (task.parent_task) {
    const crowdsourcingTasks = await userApi.getTasks<CrowdsourcingTask>(0, {
      all: true,
      parent_task_id: task.parent_task,
      type: 'crowdsourcing-task',
      detail: true,
    });

    // The creation event can arrive before the first contribution links itself back to this review.
    const firstContribution = task.parameters?.[0];
    const ready = crowdsourcingTasks.tasks.filter(
      t => t.status === 2 && (t.state.reviewTask === task.id || (!t.state.reviewTask && t.id === firstContribution))
    );

    for (const item of ready) {
      const revisionId = item.state.revisionId;
      if (!revisionId) {
        continue;
      }

      try {
        const revisionRequest = await userApi.getCaptureModelRevision(revisionId);
        if (hasTabularFlaggedCells(revisionRequest)) {
          hasFlaggedSubmissions = true;
          break;
        }
      } catch {
        // Ignore revision load errors for assignment fallback logic.
      }
    }
  }

  const { reviewerPool, adminsAreReviewers, randomlyAssignReviewer, manuallyAssignedReviewer } = project.config;
  const roles = ['trusted-user', 'reviewer'];
  const hasPool = Boolean(reviewerPool?.length);
  const reviewers =
    hasPool || randomlyAssignReviewer
      ? await context.siteManager.getUsersByRoles(siteId, roles, hasPool || Boolean(adminsAreReviewers))
      : [];
  const pool = reviewers.filter(
    user => (!hasPool || reviewerPool?.includes(user.id)) && (!hasFlaggedSubmissions || !user.automated)
  );
  const parent =
    task.parent_task && task.parent_task !== project.task_id
      ? await userApi.getTask(task.parent_task, { all: true, assignee: true })
      : undefined;
  const subject = parseUrn(task.subject);
  const manifest =
    subject?.type === 'manifest' ? subject : parseUrn(task.subject_parent || parent?.subject_parent || '');
  const manifestSubject =
    project.config.claimGranularity === 'manifest' &&
    project.config.keepManifestReviewsTogether !== false &&
    manifest?.type === 'manifest'
      ? `urn:madoc:manifest:${manifest.id}`
      : undefined;

  const assign = async (user: { id: number; name: string }, reason: string) => {
    await userApi.assignUserToTask(task.id, { id: `urn:madoc:user:${user.id}`, name: user.name });
    return { user, reason };
  };
  const getAvailableUser = async (id: number) => {
    try {
      const user = await context.siteManager.getSiteUserById(id, siteId);
      return user.site_role && (!hasFlaggedSubmissions || !user.automated) ? user : undefined;
    } catch (error) {
      if (!(error instanceof NotFoundError)) throw error;
      return undefined;
    }
  };

  const pick = async () => {
    const current = await userApi.getTask(task.id, { all: true, assignee: true });
    if (current.status === -1 || current.status === 3) {
      return { user: null, reason: 'This review is closed.' };
    }

    if (manifestSubject) {
      // The assignment itself is the durable record. Renewed or concurrent queue jobs
      // read it under the same project/manifest lock before choosing another reviewer.
      const currentAssignee = current.assignee && !current.assignee.is_service && parseUrn(current.assignee.id);
      if (currentAssignee && currentAssignee.type === 'user') {
        return { user: currentAssignee, reason: 'This review already has an assignee.' };
      }

      const query = { root_task_id: project.task_id, type: 'crowdsourcing-review', detail: true, all_tasks: true };
      const [canvasReviews, manifestReviews] = await Promise.all([
        userApi.getTasks(1, { ...query, subject_parent: manifestSubject, all: true }),
        userApi.getTasks(1, { ...query, subject: manifestSubject, all: true }),
      ]);
      const related = [...canvasReviews.tasks, ...manifestReviews.tasks].sort(
        (a, b) => (a.created_at || '').localeCompare(b.created_at || '') || (a.id || '').localeCompare(b.id || '')
      );

      // Use the first surviving eligible assignment, including completed reviews.
      // Rejected records and reviewers no longer in scope cannot anchor future work.
      for (const sibling of related) {
        const assignee = sibling.assignee;
        if (sibling.status === -1 || sibling.id === task.id || !assignee || assignee.is_service) continue;
        const reviewer = parseUrn(assignee.id);
        if (reviewer?.type !== 'user') continue;
        const candidate = pool.find(user => user.id === reviewer.id);
        if (candidate) return assign(candidate, 'Assigned to the reviewer already working on this manifest.');
        if (!hasPool && !randomlyAssignReviewer) {
          if (manuallyAssignedReviewer && reviewer.id !== Number(manuallyAssignedReviewer)) continue;
          const user = await getAvailableUser(reviewer.id);
          if (
            user &&
            (manuallyAssignedReviewer || user.site_role === 'admin' || roles.includes(user.site_role || ''))
          ) {
            return assign(user, 'Assigned to the reviewer already working on this manifest.');
          }
        }
      }
    }

    if (!hasPool && !hasFlaggedSubmissions && parent?.assignee && !parent.assignee.is_service) {
      const assignee = parseUrn(parent.assignee.id);
      const user = assignee?.type === 'user' ? await getAvailableUser(assignee.id) : undefined;
      if (user) return assign(user, 'Parent task is assigned to this user.');
    }

    const candidate = pool[Math.floor(Math.random() * pool.length)];
    if (candidate) {
      return assign(
        candidate,
        hasPool ? 'Assigned from the project reviewer pool.' : 'Randomly assigned from the site reviewers.'
      );
    }
    if (hasPool || (randomlyAssignReviewer && !hasFlaggedSubmissions)) {
      return { user: null, reason: 'No eligible reviewers are available.' };
    }

    if (manuallyAssignedReviewer) {
      const user = await getAvailableUser(Number(manuallyAssignedReviewer));
      if (user) {
        return assign(user, 'Assigned to the configured custom reviewer.');
      }
    }

    const admins = (await context.siteManager.getUsersByRoles(siteId, ['admin'])).filter(
      user => !hasFlaggedSubmissions || !user.automated
    );
    if (!admins.length) return { user: null, reason: 'No eligible reviewers are available.' };
    const creator = await context.siteManager.getSiteCreator(siteId).catch(error => {
      if (!(error instanceof NotFoundError)) throw error;
      return undefined;
    });
    const fallback = admins.find(user => user.id === creator?.id) || admins[0];
    return assign(fallback, 'Unable to find a reviewer, falling back to a site admin.');
  };

  const parentId = task.parent_task;
  context.response.body =
    parentId || manifestSubject
      ? await context.connection.transaction(async connection => {
          if (parentId) await lockReviewParent(connection, parentId);
          if (manifestSubject) {
            const key = `madoc:reviewer:${siteId}:${project.id}:${manifestSubject}`;
            await connection.query(sql`select pg_advisory_xact_lock(hashtext(${key})::bigint)`);
          }
          return pick();
        })
      : await pick();
};
