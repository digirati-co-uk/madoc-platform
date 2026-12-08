import { generateId } from '../../frontend/shared/capture-models/helpers/generate-id';
import { CaptureModel } from '../../frontend/shared/capture-models/types/capture-model';
import { findUseManifestTaskFromList } from '../../utility/claim-utilities';
import { NotFound } from '../../utility/errors/not-found';
import { parseUrn } from '../../utility/parse-urn';
import { isContinuableTaskStatus } from '../../utility/resource-status';
import { BaseTask } from './base-task';
import { ApiClient } from '../api';
import { CrowdsourcingManifestTask, syncManifestTaskStatus } from './crowdsourcing-manifest-task';
import { CrowdsourcingReview } from './crowdsourcing-review';
import * as reviewTask from './crowdsourcing-review';
import { CaptureModelSnippet } from '../../types/schemas/capture-model-snippet';
import { CrowdsourcingCanvasTask } from './crowdsourcing-canvas-task';

export const type = 'crowdsourcing-task';

export const status = [
  // 0 - not started
  'not started',
  // 1 - accepted
  'accepted',
  // 2 - in progress
  'in review',
  // 3 - done
  'done',
  // 4+ custom
  // ...
] as const;

type CaptureModelId = string | null;
type StructureId = string | null;
type SubjectType = string;

/**
 * This is the task that gets assigned directly to a user and represents
 * a
 */
export interface CrowdsourcingTask extends BaseTask {
  type: 'crowdsourcing-task';

  /**
   * Parameters:
   * - Capture model ID
   */
  parameters: [CaptureModelId, StructureId, SubjectType];

  /**
   * Status:
   *
   * -1 - Rejected
   *  0 - Not started
   *  1 - In progress
   *  2 - In review
   *  3 - Accepted
   *  4 - Changes requested.
   */
  status: -1 | 0 | 1 | 2 | 3 | 4;
  state: {
    revisionId?: string;
    reviewTask?: string;
    // Can start adding to this as we need.
    changesRequested?: string | null;
    rejectedMessage?: string | null;
    mergeId?: string;
    warningTime?: number;
    userManifestTask?: string | null;
  };
}

function linkedReviewId(task: CrowdsourcingTask) {
  return task.state?.reviewTask || task.delegated_task;
}

async function getTaskIfPresent<Task extends BaseTask>(api: ApiClient, taskId: string) {
  try {
    return await api.getTask<Task>(taskId);
  } catch (error) {
    if (!(error instanceof NotFound)) throw error;
  }
}

async function settleLinkedReview(task: CrowdsourcingTask, api: ApiClient) {
  const parentId = task.parent_task;
  if (!parentId) return;

  const reviewId = linkedReviewId(task);
  const review = reviewId
    ? await getTaskIfPresent<CrowdsourcingReview>(api, reviewId)
    : (
        await api.getTasks<CrowdsourcingReview>(0, {
          all: true,
          detail: true,
          parent_task_id: parentId,
          type: 'crowdsourcing-review',
        })
      ).tasks.find(candidate => candidate.parameters?.[0] === task.id);

  if (!review?.id || review.type !== 'crowdsourcing-review' || review.parent_task !== parentId || review.status === 3) {
    return;
  }

  // Other reviews can exist under the same parent. Only contributions linked to this review count.
  const siblings = await api.getTasks<CrowdsourcingTask>(0, {
    all: true,
    detail: true,
    parent_task_id: parentId,
    type,
  });
  let hasApproval = task.status === 3;
  for (const sibling of siblings.tasks) {
    if (!sibling.id || sibling.id === task.id || sibling.status === -1) continue;
    // The list endpoint omits delegated_task. Read the full record for older links without reviewTask.
    const contribution = linkedReviewId(sibling) ? sibling : await getTaskIfPresent<CrowdsourcingTask>(api, sibling.id);
    if (!contribution || contribution.status === -1) continue;
    const link = linkedReviewId(contribution);
    if (link ? link !== review.id : contribution.id !== review.parameters?.[0]) continue;
    if (contribution.status !== 3) return;
    hasApproval = true;
  }

  const status = hasApproval ? 3 : -1;
  if (review.status !== status) {
    await api.updateTask<CrowdsourcingReview>(review.id, {
      status,
      status_text: hasApproval ? 'All reviews completed' : 'rejected',
    });
  }
}

export function createTask({
  projectId,
  userId,
  name,
  taskName,
  subject,
  parentSubject,
  resourceType,
  captureModel,
  structureId,
  reviewId,
  revisionId,
  warningTime,
  userManifestTask,
}: {
  projectId: number;
  userId: number;
  name: string;
  taskName: string;
  subject: string;
  parentSubject?: string;
  resourceType: string;
  captureModel?: (CaptureModel | CaptureModelSnippet) & { id: string };
  structureId?: string;
  reviewId?: string;
  revisionId?: string;
  userManifestTask?: string;
  warningTime?: number;
}): CrowdsourcingTask {
  return {
    name: `${name || 'User'}: submission ${taskName}`,
    type,
    subject,
    subject_parent: parentSubject,
    assignee: {
      id: `urn:madoc:user:${userId}`,
      name,
    },
    status: 0,
    status_text: revisionId || reviewId ? 'not started' : 'assigned',
    state: {
      reviewTask: reviewId,
      revisionId,
      warningTime,
      userManifestTask,
    },
    context: projectId ? [`urn:madoc:project:${projectId}`] : undefined,
    parameters: [captureModel ? captureModel.id : null, structureId || null, resourceType],
    delegated_task: reviewId,
    events: [
      // When the task is marked as error (remove?)
      'madoc-ts.status.-1',
      // When the task is marked as review - response will be to create a review based on config
      'madoc-ts.status.2',
      // When the task is marked as done
      'madoc-ts.status.3',
      // Changes requested.
      'madoc-ts.status.4',
    ],
  };
}

export const jobHandler = async (name: string, taskId: string, api: ApiClient) => {
  switch (name) {
    case 'status.-1': {
      const task = await api.getTask<CrowdsourcingTask>(taskId);
      if (task.status !== -1) return;
      await settleLinkedReview(task, api);

      const userId = task.assignee?.id;
      try {
        if (task.parent_task) {
          const parent = await api.getTask<CrowdsourcingManifestTask>(task.parent_task, { all: true, assignee: true });
          if (parent.type === 'crowdsourcing-manifest-task') {
            await syncManifestTaskStatus(parent, api);
            if (userId && parseUrn(task.subject)?.type === 'manifest') {
              // Legacy canvas contributions can sit directly under the manifest.
              // Their own rejection events settle their respective reviews.
              for (const sibling of parent.subtasks || []) {
                if (
                  sibling.type === type &&
                  parseUrn(sibling.subject)?.type === 'canvas' &&
                  sibling.assignee?.id === userId &&
                  sibling.status !== -1 &&
                  sibling.status !== 3
                ) {
                  await api.updateTask(sibling.id, { status: -1, status_text: 'unassigned' });
                }
              }
            }
          }
        }
      } catch (err) {
        console.log('Error updating parent after contribution rejection', err);
      }
      try {
        if (userId && task.status_text !== 'abandoned') {
          const user = parseUrn(userId);
          if (user && user.id) {
            const subject = task.metadata?.subject;
            await api.notifications.createNotification({
              id: generateId(),
              title: 'Your submission was rejected.',
              summary: task.name,
              thumbnail: subject?.thumbnail,
              action: {
                id: 'crowdsourcing-task:changes',
                link: `urn:madoc:task:${task.id}`,
              },
              user: user.id,
            });
          }
        }
      } catch (err) {
        console.log('Error notifying contributor of rejection', err);
      }

      break;
    }
    case 'status.2': {
      const task = await api.getTask<CrowdsourcingTask>(taskId);
      if (task.status !== 2) return;

      try {
        if (task.root_task && task.subject_parent && task.assignee && parseUrn(task.subject)?.type === 'canvas') {
          const projects = await api.getProjects(0, { root_task_id: task.root_task });
          if (projects.projects.length) {
            const project = projects.projects[0] ? await api.getProject(projects.projects[0].id) : undefined;
            if (project) {
              // We have the ful project here.
              const manifestClaims = project.config.claimGranularity === 'manifest';
              const onlyManifest = project.config.shadow?.showCaptureModelOnManifest || false;

              if (manifestClaims && !onlyManifest) {
                const manifestTasks = await api.getTasks(0, {
                  subject: task.subject_parent,
                  root_task_id: task.root_task,
                  detail: true,
                });
                const realManifestTask = manifestTasks.tasks.find(
                  t => t.status !== -1 && t.type === 'crowdsourcing-manifest-task'
                );
                if (realManifestTask && realManifestTask.id) {
                  // We have a real task.
                  const parsedManifest = parseUrn(realManifestTask.subject);
                  if (parsedManifest) {
                    const manifestStructure = await api.getManifestStructure(parsedManifest.id);
                    const subjects = manifestStructure.items.map(item => `urn:madoc:canvas:${item.id}`);
                    const statuses = await api.getTaskSubjects(task.root_task, subjects, {
                      type: 'crowdsourcing-task',
                      assigned_to: task.assignee.id,
                    });

                    const ids = statuses.subjects
                      .filter(s => s.status === 2 || s.status === 3)
                      .map(s => s.subject)
                      .filter(s => s.startsWith('urn:madoc:canvas:'));

                    const found = manifestStructure.items.find(item => {
                      return ids.indexOf(`urn:madoc:canvas:${item.id}`) === -1;
                    });
                    if (!found) {
                      // The manifest task is done!
                      const userManifestTask = await api.getTasks(0, {
                        parent_task_id: realManifestTask.id,
                        type: 'crowdsourcing-task',
                        subject: realManifestTask.subject,
                        detail: true,
                      });
                      const foundManifestTask = findUseManifestTaskFromList(
                        parsedManifest.id,
                        task.assignee.id,
                        userManifestTask.tasks
                      );
                      if (
                        foundManifestTask?.status !== undefined &&
                        isContinuableTaskStatus(foundManifestTask.status)
                      ) {
                        await api.updateTask(foundManifestTask.id, {
                          status: 2,
                          status_text: 'in review',
                        });
                      } else if (!foundManifestTask) {
                        console.log('not found manifest task');
                      }
                    } else {
                      console.log('not found manifest iiif');
                    }
                  } else {
                    console.log('parsed manifest not found');
                  }
                } else {
                  console.log('real manifest task not found');
                }
              } else if (onlyManifest) {
                // @todo At this point we are editing a manifest task, maybe?
              } else {
                console.log('manifest claim not valid');
              }
            } else {
              console.log('project not found');
            }
          } else {
            console.log('project not found');
          }
        }
      } catch (err) {
        console.log('Error updating manifest submission', err);
      }

      const reviewId = linkedReviewId(task);
      if (reviewId) {
        // If the task has already been reviewed, then mark the review task as having new changes.
        await api.updateTask(reviewId, { status: 5, status_text: 'new changes' });
      } else if (task.parent_task) {
        // Check if review exists.
        const existingReviews = await api.getTasks(0, {
          parent_task_id: task.parent_task,
          type: 'crowdsourcing-review',
          status: [0, 1, 2, 4],
        });
        if (existingReviews.tasks.length === 0) {
          // If this is the first review, create the new task.
          const response = await api.addSubtasks(reviewTask.createTask(task), task.parent_task);
          await api.updateTask(task.id, { state: { reviewTask: response.id }, delegated_task: response.id });
        } else {
          // We'll just use the first available review.
          const firstExisting = existingReviews.tasks[0];
          const id = firstExisting.id;
          if (id) {
            await api.updateTask(task.id, {
              state: { reviewTask: firstExisting.id },
              delegated_task: firstExisting.id,
            });

            // And then we update the review status.
            if (firstExisting.status === 1) {
              await api.updateTask(firstExisting.id, { status: 2, status_text: 'New submission' });
            }
          }
        }

        const parent = await api.getTask<CrowdsourcingCanvasTask>(task.parent_task);
        if (parent.status !== 3 && parent.status !== 2) {
          await api.updateTask(parent.id, {
            status: 2,
            status_text: `In progress`,
          });
        }
      }
      break;
    }
    case 'status.3': {
      const task = await api.getTask<CrowdsourcingTask>(taskId);
      if (task.status !== 3) return;
      await settleLinkedReview(task, api);
      if (task.parent_task) {
        const parent = await api.getTask<CrowdsourcingCanvasTask | CrowdsourcingManifestTask>(task.parent_task, {
          detail: true,
          all: true,
          assignee: true,
        });
        if (parent.type === 'crowdsourcing-canvas-task' || parent.type === 'crowdsourcing-manifest-task') {
          const approvalsRequired = parent.state.approvalsRequired || 1;
          if (approvalsRequired) {
            const assignees: string[] = [];
            for (const subtask of parent.subtasks || []) {
              if (subtask.type !== 'crowdsourcing-task') continue;
              if (subtask.assignee && assignees.indexOf(subtask.assignee.id) === -1) {
                assignees.push(subtask.assignee.id);
              }
              if (assignees.length >= approvalsRequired) {
                await api.updateTask(parent.id, {
                  status: 3,
                  status_text: `Complete`,
                });
                break;
              }
            }
          }
        }

        if (parent.status !== 3 && parent.status !== 2) {
          await api.updateTask(parent.id, {
            status: 2,
            status_text: `In progress`,
          });
        }
      }

      // Notify user
      const userId = task.assignee?.id;
      if (userId) {
        const user = parseUrn(userId);
        if (user && user.id) {
          const subject = task.metadata?.subject;
          await api.notifications.createNotification({
            id: generateId(),
            title: 'Your contribution has been accepted',
            summary: task.name,
            thumbnail: subject?.thumbnail,
            action: {
              id: 'crowdsourcing-task:complete',
              link: `urn:madoc:task:${task.id}`,
            },
            user: user.id,
          });

          const projects = await api.getProjects(0, { root_task_id: task.root_task });
          if (projects.projects.length) {
            const project = projects.projects[0] ? await api.getProject(projects.projects[0].id) : undefined;
            if (project) {
              // Add user to project
              await api.addProjectMember(project.id, user.id);
            }
          }
        }
      }

      // Reindex resource after annotating is complete.
      try {
        const parsed = parseUrn(task.subject);
        if (parsed) {
          switch (parsed.type) {
            case 'canvas':
              await api.indexCanvas(parsed.id);
              break;
            case 'manifest':
              await api.indexManifest(parsed.id);
              break;
          }
        }
      } catch (err) {
        // Non-fatal error here.
        console.log('error while re-indexing', err);
      }

      break;
    }

    case 'status.4': {
      // Changes requested.
      const task = await api.getTask(taskId);
      if (task) {
        const userId = task.assignee?.id;
        if (userId) {
          const user = parseUrn(userId);
          if (user && user.id) {
            const subject = task.metadata?.subject;
            await api.notifications.createNotification({
              id: generateId(),
              title: 'Changes requested on your submission',
              summary: task.name,
              thumbnail: subject?.thumbnail,
              action: {
                id: 'crowdsourcing-task:changes',
                link: `urn:madoc:task:${task.id}`,
              },
              user: user.id,
            });
          }
        }
      }
      break;
    }

    case 'assigned': {
      const task = await api.getTask<CrowdsourcingReview>(taskId);

      let message = 'You have been assigned a task';
      const subject = task.subject ? parseUrn(task.subject) : undefined;
      if (subject && subject.type === 'manifest') {
        message = 'You have been assigned a manifest';
      }
      if (subject && subject.type === 'canvas') {
        message = 'You have been assigned an image';
      }

      await api.notifications.taskAssignmentNotification(message, task);

      break;
    }
  }
};
