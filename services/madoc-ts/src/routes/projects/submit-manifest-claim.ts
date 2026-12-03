import { api } from '../../gateway/api.server';
import { RouteMiddleware } from '../../types/route-middleware';
import { allowsEarlyManifestSubmission } from '../../utility/allow-early-manifest-submission';
import { NotFound } from '../../utility/errors/not-found';
import { userWithScope } from '../../utility/user-with-scope';

export const submitManifestClaim: RouteMiddleware<{
  id: string;
  manifestId: string;
  claimId: string;
}> = async context => {
  const { id: userId, siteId, userUrn } = userWithScope(context, ['models.contribute']);
  const userApi = api.asUser({ userId, siteId }, {}, true);
  const siteApi = api.asUser({ siteId }, {}, true);
  context.disposableApis.push(userApi, siteApi);

  const project = await userApi.getProject(context.params.id);
  if (project.status !== 1 || !project.task_id || !allowsEarlyManifestSubmission(project.config)) {
    throw new NotFound();
  }

  const task = await siteApi.getTask(context.params.claimId, { assignee: true });
  if (
    task.type !== 'crowdsourcing-task' ||
    task.root_task !== project.task_id ||
    task.subject !== `urn:madoc:manifest:${context.params.manifestId}` ||
    task.assignee?.id !== userUrn
  ) {
    throw new NotFound();
  }

  // The last canvas may have triggered automatic review while the dialog was open.
  if (task.status === 2) {
    context.response.status = 204;
    return;
  }
  if (task.status !== 1 && task.status !== 4) {
    throw new NotFound();
  }

  // Leave canvas tasks as they are. The usual status transition queues the manifest review.
  await siteApi.updateTask(task.id, { status: 2, status_text: 'in review' });
  context.response.status = 204;
};
