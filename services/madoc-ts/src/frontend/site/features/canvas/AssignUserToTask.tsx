import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BaseTask } from '../../../../gateway/tasks/base-task';
import { isDraftResourceClaim } from '../../../../utility/claim-utilities';
import { parseUrn } from '../../../../utility/parse-urn';
import { Button } from '../../../shared/navigation/Button';
import { ErrorMessage } from '../../../shared/callouts/ErrorMessage';
import { AutocompleteUser, UserAutocomplete } from '../UserAutocomplete';
import { apiHooks } from '../../../shared/hooks/use-api-query';
import { useRouteContext } from '../../hooks/use-route-context';

type AssignCanvasToUserProps = {
  taskId: string;
  status?: number;
  taskType?: string;
  onAssignUser: (user: AutocompleteUser) => void | Promise<void>;
  onUnassignUser?: (taskId: string, userId: number) => Promise<void>;
};

export function AssignTaskToUser({ taskId, status, taskType, onAssignUser, onUnassignUser }: AssignCanvasToUserProps) {
  const { t } = useTranslation();
  const { projectId } = useRouteContext();
  const { data: task, refetch } = apiHooks.getTask(() => [taskId, { all: true, detail: true, assignee: true }]);
  const [selectedUser, setSelectedUser] = useState<AutocompleteUser | undefined>();
  const [selectedError, setSelectedError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const assignees = useMemo(() => {
    if (!task || !task.subtasks) {
      return [];
    }
    const users: Record<string, { id: string; name: string; tasks: NonNullable<BaseTask['subtasks']> }> = {};
    for (const subtask of task.subtasks) {
      if (taskType && taskType !== subtask.type) {
        continue;
      }
      if (typeof status !== 'undefined' && subtask.status !== status) {
        continue;
      }
      if (subtask.status === -1 && subtask.status_text === 'abandoned') {
        continue;
      }
      if (subtask.assignee) {
        if (users[subtask.assignee.id]) {
          users[subtask.assignee.id].tasks.push(subtask);
        } else {
          users[subtask.assignee.id] = {
            id: subtask.assignee.id,
            name: subtask.assignee.name || 'unknown',
            tasks: [subtask],
          };
        }
      }
    }
    return Object.values(users);
  }, [status, taskType, task]);

  const updateAssignment = async (update: () => void | Promise<void>, errorMessage: string) => {
    setSelectedError('');
    setIsLoading(true);
    try {
      await update();
      await refetch();
    } catch (err) {
      setSelectedError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  if (!task || !projectId) {
    return null;
  }

  return (
    <div>
      {assignees.length ? (
        <>
          <h4>{t('Currently assigned')}</h4>
          <ul>
            {assignees.map(assignee => {
              const draft = assignee.tasks.find(isDraftResourceClaim);
              const user = parseUrn(assignee.id);
              return (
                <li key={assignee.id} className="flex items-center gap-3">
                  <strong>{assignee.name}</strong>
                  {onUnassignUser && draft && user?.type === 'user' ? (
                    <button
                      type="button"
                      className="text-sm text-[var(--madoc-accent-link)] underline disabled:opacity-50"
                      disabled={isLoading}
                      onClick={() => {
                        if (window.confirm(t('Unassign this canvas so someone else can work on it?'))) {
                          void updateAssignment(
                            () => onUnassignUser(draft.id, user.id),
                            t('Could not unassign this canvas.')
                          );
                        }
                      }}
                    >
                      {t('Unassign')}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      ) : null}

      <div>
        <h4>{t('Assign to user')}</h4>
        {selectedError ? <ErrorMessage>{selectedError}</ErrorMessage> : null}
        <div style={{ display: 'flex' }}>
          <div style={{ flex: '1 1 0px', marginRight: 10 }}>
            <UserAutocomplete
              clearable
              initialQuery
              roles={['admin', 'trusted-user', 'reviewer', 'limited-reviewer', 'transcriber', 'limited-transcriber']}
              value={selectedUser}
              updateValue={user => {
                const alreadyAssigned = user ? assignees.find(u => u.id === `urn:madoc:user:${user.id}`) : undefined;
                if (alreadyAssigned) {
                  setSelectedUser(undefined);
                  setSelectedError(t('User is already assigned to this task'));
                } else {
                  setSelectedError('');
                  setSelectedUser(user);
                }
              }}
            />
          </div>
          <Button
            $primary
            disabled={!selectedUser || isLoading}
            onClick={() => {
              if (selectedUser) {
                void updateAssignment(async () => {
                  await onAssignUser(selectedUser);
                  setSelectedUser(undefined);
                }, t('Could not assign this user.'));
              }
            }}
          >
            {t('Assign user')}
          </Button>
        </div>
      </div>
    </div>
  );
}
