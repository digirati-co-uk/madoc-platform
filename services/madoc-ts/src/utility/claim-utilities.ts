import { BaseTask } from '../gateway/tasks/base-task';
import { CrowdsourcingCanvasTask } from '../gateway/tasks/crowdsourcing-canvas-task';
import { CrowdsourcingCollectionTask } from '../gateway/tasks/crowdsourcing-collection-task';
import { CrowdsourcingManifestTask } from '../gateway/tasks/crowdsourcing-manifest-task';
import { CrowdsourcingTask } from '../gateway/tasks/crowdsourcing-task';
import { ProjectFull } from '../types/project-full';
import { RESOURCE_STATUS_IN_PROGRESS, RESOURCE_STATUS_SUBMITTED } from './resource-status';

export function resourceTaskCountsAsContribution(task: BaseTask) {
  return task.type === 'crowdsourcing-task' && task.status !== -1;
}

export function isContributionInReview(task: BaseTask) {
  return task.type === 'crowdsourcing-task' && task.status === RESOURCE_STATUS_SUBMITTED;
}

export function canUpdateCanvasContributionInReview(
  task: BaseTask,
  status: number | undefined,
  revisionId: string | undefined
) {
  if (!isContributionInReview(task)) return true;

  const submittedRevision = task.state?.revisionId;
  if (revisionId !== undefined && revisionId !== submittedRevision) return false;
  // A submission without a revision marks the canvas as unusable. The transcription
  // workflow uses an in-progress update without a revision to undo that marker.
  return (
    status === undefined ||
    status === RESOURCE_STATUS_SUBMITTED ||
    (!submittedRevision && status === RESOURCE_STATUS_IN_PROGRESS)
  );
}

export function canUserClaimResource(options: {
  task: Partial<
    Pick<CrowdsourcingCanvasTask | CrowdsourcingManifestTask | CrowdsourcingCollectionTask, 'state' | 'subtasks'>
  >;
  manifestClaim?: CrowdsourcingTask | boolean;
  config: ProjectFull['config'];
  userId: number;
  revisionId?: string;
  ignoreCapacity?: boolean;
}) {
  // The caller has already checked the user's permission to claim.
  if (options.config.claimGranularity === 'manifest' && !options.manifestClaim) {
    return false;
  }

  const maxContributors = options.task.state?.maxContributors || options.config.maxContributionsPerResource;

  const preventContributionAfterRejection = options.config.modelPageOptions?.preventContributionAfterRejection;
  const preventMultipleUserSubmissionsPerResource =
    options.config.modelPageOptions?.preventMultipleUserSubmissionsPerResource;

  // check if max submissions or has been rejected
  let hasUserAlreadyClaimed = false;
  if (preventMultipleUserSubmissionsPerResource || preventContributionAfterRejection) {
    for (const subtask of options.task.subtasks || []) {
      if (
        subtask.type === 'crowdsourcing-task' &&
        subtask.status_text !== 'abandoned' &&
        subtask.assignee &&
        subtask.assignee.id === `urn:madoc:user:${options.userId}`
      ) {
        if (preventContributionAfterRejection && subtask.status === -1) {
          return false;
        }

        if (
          preventMultipleUserSubmissionsPerResource &&
          (subtask.status === 2 || subtask.status === 3) &&
          options.revisionId !== subtask?.state?.revisionId
        ) {
          return false;
        }

        hasUserAlreadyClaimed = true;
      }
    }
  }

  // A manifest assignment can reserve capacity without bypassing per-user restrictions.
  if (options.ignoreCapacity || maxContributors === false || typeof maxContributors === 'undefined') {
    return true;
  }

  if (hasUserAlreadyClaimed) {
    return true;
  }
  const subtasks = (options.task.subtasks || []).filter(resourceTaskCountsAsContribution);

  // check unique contributors
  const users: string[] = [];
  for (const task of subtasks) {
    if (task.assignee) {
      if (task.assignee.id !== `urn:madoc:user:${options.userId}` && !users.includes(task.assignee.id)) {
        users.push(task.assignee.id);
      }
    }
  }

  return users.length < maxContributors;
}

export function findUseManifestTaskFromList(manifestId: number | string, userId: number | string, tasks: BaseTask[]) {
  if (tasks.length === 0) {
    return undefined;
  }

  const foundActive = tasks.find(task => {
    return (
      task.type === 'crowdsourcing-task' &&
      task.subject === (typeof manifestId === 'string' ? manifestId : `urn:madoc:manifest:${manifestId}`) &&
      task.assignee &&
      task.assignee.id === (typeof userId === 'string' ? userId : `urn:madoc:user:${userId}`) &&
      task.status !== -1
    );
  });

  if (foundActive) {
    return foundActive;
  }

  return tasks.find(task => {
    return (
      task.type === 'crowdsourcing-task' &&
      task.subject === (typeof manifestId === 'string' ? manifestId : `urn:madoc:manifest:${manifestId}`) &&
      task.assignee &&
      task.assignee.id === (typeof userId === 'string' ? userId : `urn:madoc:user:${userId}`)
    );
  });
}

export function findUserManifestTask(manifestId: number | string, userId: number, parent?: BaseTask) {
  if (!parent || !parent.subtasks) {
    return undefined;
  }

  return findUseManifestTaskFromList(manifestId, userId, parent.subtasks);
}

export function isDraftResourceClaim(task: Pick<BaseTask, 'type' | 'status'>) {
  return task.type === 'crowdsourcing-task' && (task.status === 0 || task.status === 1);
}
