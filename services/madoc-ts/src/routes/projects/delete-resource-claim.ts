import { api } from '../../gateway/api.server';
import { RouteMiddleware } from '../../types/route-middleware';
import { isDraftResourceClaim } from '../../utility/claim-utilities';
import { NotFound } from '../../utility/errors/not-found';
import { RequestError } from '../../utility/errors/request-error';
import { userWithScope } from '../../utility/user-with-scope';
import {
  ensureProjectTaskStructure,
  getCanonicalClaim,
  getTaskFromClaim,
  ResourceClaim,
  verifyResourceInProject,
} from './create-resource-claim';

export const deleteResourceClaim: RouteMiddleware<
  { id: string },
  ResourceClaim & { taskId?: string }
> = async context => {
  const { id: userId, siteId, siteUrn, scope } = userWithScope(context, ['models.contribute']);
  const { taskId, userId: requestedUserId, canvasId } = context.requestBody;
  const isTaskAdmin = scope.includes('site.admin') || scope.includes('tasks.admin');
  const canAbandonOnBehalf = isTaskAdmin || (!canvasId && scope.includes('tasks.create'));

  if (requestedUserId && requestedUserId !== userId && !canAbandonOnBehalf) {
    throw new NotFound();
  }

  const userApi = api.asUser({ userId: userId, siteId });
  const siteApi = api.asUser({ siteId });
  const project = await userApi.getProject(context.params.id);
  const projectId = project.id;
  const claim = await getCanonicalClaim(context.requestBody, siteId, projectId, userId);

  await verifyResourceInProject(context, siteId, projectId, claim);

  const config = await userApi.getProjectConfiguration(
    projectId,
    siteUrn,
    context.externalConfig.defaultSiteConfiguration
  );

  if (claim.canvasId) {
    if (
      config.claimGranularity === 'manifest' ||
      config.contributionMode === 'transcription' ||
      (config.preventCanvasClaimRelease && !isTaskAdmin)
    ) {
      throw new RequestError('Individual canvas claims cannot be released in this project');
    }

    const subject = `urn:madoc:canvas:${claim.canvasId}`;
    const subjectParent = `urn:madoc:manifest:${claim.manifestId}`;
    const assignee = `urn:madoc:user:${claim.userId}`;
    const task = taskId
      ? await siteApi.getTask(encodeURIComponent(taskId))
      : (
          await siteApi.getTasks(0, {
            root_task_id: project.task_id,
            subject,
            type: 'crowdsourcing-task',
            assignee,
            status: [0, 1],
            all_tasks: true,
            detail: true,
          })
        ).tasks.find(
          candidate =>
            (!candidate.subject_parent || candidate.subject_parent === subjectParent) &&
            (!claim.revisionId || !candidate.state?.revisionId || candidate.state.revisionId === claim.revisionId)
        );

    if (task) {
      if (
        task.type !== 'crowdsourcing-task' ||
        task.root_task !== project.task_id ||
        task.subject !== subject ||
        (task.subject_parent && task.subject_parent !== subjectParent) ||
        task.assignee?.id !== assignee
      ) {
        throw new NotFound();
      }

      if (isDraftResourceClaim(task)) {
        await siteApi.updateTask(task.id, { status: -1, status_text: 'abandoned' });
      } else if (task.status !== -1 || task.status_text !== 'abandoned') {
        throw new RequestError('Only unsubmitted canvas claims can be released');
      }
    }

    context.response.status = 204;
    return;
  }

  // Make sure our fancy structure exists.
  const [parent] = await ensureProjectTaskStructure(context, siteId, projectId, userId, claim, config);

  // Check for existing claim
  const [existingClaim, manifestClaim] = await getTaskFromClaim({ userId: userId, parent, claim });

  if (claim.manifestId) {
    if (manifestClaim && manifestClaim.id) {
      // 1. Delete manifest task
      await siteApi.deleteTask(manifestClaim.id);

      // 2. Mark all canvases as error on that manifest, by this user.
      const canvasTasks = await userApi.getTasks(0, {
        root_task_id: project.task_id,
        subject_parent: manifestClaim.subject,
        type: 'crowdsourcing-task',
        assignee: `urn:madoc:user:${userId}`,
        all: true,
      });

      for (const task of canvasTasks.tasks) {
        if (task.status !== 3 && task.status !== -1) {
          await siteApi.updateTask(task.id, {
            status: -1,
            status_text: 'abandoned',
          });
        }
      }
    }

    context.response.status = 204;
    return;
  }

  // Don't post an error here, it's possible they don't have a claim anymore.
  context.response.body = {
    existingClaim,
    claim,
  };

  context.response.status = 200;
};
