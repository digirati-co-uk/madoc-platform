import { RouteMiddleware } from '../../types/route-middleware';
import { api } from '../../gateway/api.server';
import { userWithScope } from '../../utility/user-with-scope';
import { NotFound } from '../../utility/errors/not-found';
import { RequestError } from '../../utility/errors/request-error';
import { canUpdateCanvasContributionInReview } from '../../utility/claim-utilities';
import { allowsEarlyManifestSubmission } from '../../utility/allow-early-manifest-submission';
import { parseUrn } from '../../utility/parse-urn';

export const statusToClaimMap = {
  [-1]: ' Rejected',
  [0]: 'Not started',
  [1]: 'In progress',
  [2]: 'Submitted',
  [3]: 'Accepted',
} as { [key: number]: string };

export const updateResourceClaim: RouteMiddleware<
  { id: string; claimId: string },
  { status: number; revisionId?: string }
> = async context => {
  const { siteId, siteUrn, userUrn } = userWithScope(context, ['models.contribute']);
  const userApi = api.asUser({ siteId });
  const taskId = context.params.claimId;
  const { status, revisionId } = context.requestBody;

  // 1. Make sure user is assigned to task.
  const task = await userApi.getTaskById(taskId);

  if (task.type !== 'crowdsourcing-task') {
    throw new NotFound();
  }

  if (!task.assignee || task.assignee.id !== userUrn) {
    throw new Error('You can only update your own resource claim, you are not assigned to this task');
  }

  if (typeof status !== 'number' || typeof statusToClaimMap[status] === 'undefined') {
    throw new Error('Invalid status');
  }

  const resourceType = parseUrn(task.subject)?.type;
  if (resourceType === 'manifest' && status === 3) {
    throw new NotFound();
  }

  const submittingManifest = resourceType === 'manifest' && status === 2;
  const updatingCanvasInReview =
    resourceType === 'canvas' && !canUpdateCanvasContributionInReview(task, status, revisionId);
  if (submittingManifest || updatingCanvasInReview) {
    const project = await userApi.getProject(context.params.id);
    const projectUrn = `urn:madoc:project:${project.id}`;
    if (!task.context?.includes(projectUrn) && (!project.task_id || task.root_task !== project.task_id)) {
      throw new NotFound();
    }

    const config = await userApi.getProjectConfiguration(
      project.id,
      siteUrn,
      context.externalConfig.defaultSiteConfiguration
    );
    if (submittingManifest && !config.shadow?.showCaptureModelOnManifest) {
      if (project.status !== 1 || !project.task_id || task.root_task !== project.task_id) throw new NotFound();
      if (task.status === 2) {
        context.response.body = { claim: task };
        context.response.status = 200;
        return;
      }
      if (!allowsEarlyManifestSubmission(config) || (task.status !== 1 && task.status !== 4)) throw new NotFound();
      context.response.body = {
        claim: await userApi.updateTask(task.id, { status: 2, status_text: 'in review' }),
      };
      context.response.status = 200;
      return;
    }
    if (updatingCanvasInReview && config.modelPageOptions?.preventContributionAfterSubmission) {
      throw new RequestError('Cannot update task in review');
    }
  }

  // 2. Update task status and revision.
  context.response.body = {
    claim: await userApi.updateTask(task.id, {
      status,
      status_text: statusToClaimMap[status],
      state: {
        revisionId,
      },
    }),
  };
  context.response.status = 200;
};
