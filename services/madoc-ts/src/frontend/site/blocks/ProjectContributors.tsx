import React from 'react';
import { blockEditorFor } from '../../../extensions/page-blocks/block-editor-for';
import { useProject } from '../hooks/use-project';
import { useApiTaskSearch } from '../../shared/hooks/use-api-task-search';
import { CrowdsourcingTask } from '../../../gateway/tasks/crowdsourcing-task';
import { useTranslation } from 'react-i18next';
import { useBots } from '../../shared/hooks/use-bots';
import { makeColorAccessible } from '../../shared/utility/make-color-accessible';

export function Pill({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div
      className="min-w-0 max-w-full rounded-[3px] bg-[color-mix(in_srgb,var(--madoc-accent)_8%,white)] p-[5px] text-xs text-[var(--madoc-accent-link)] [overflow-wrap:anywhere]"
      style={style}
    >
      {children}
    </div>
  );
}

interface ProjectContributors {
  background?: string;
  textColor?: string;
  showBots?: boolean;
}

export function ProjectContributors(props: ProjectContributors) {
  const { t } = useTranslation();
  const { data: project } = useProject();
  const { data } = useApiTaskSearch<CrowdsourcingTask>({
    all: true,
    root_task_id: project?.task_id,
    type: 'crowdsourcing-task',
    detail: true,
  });

  const users = data?.tasks.map(task => task.assignee);
  const ids = users?.map(u => u?.id);
  const contributors = users?.filter((user, index) => !ids?.includes(user?.id, index + 1));

  const [, isBot] = useBots();

  if (!data || !contributors?.length) return <p>No contributors yet</p>;

  return (
    <div className="min-w-0">
      <h3 className="my-2 text-[14px] font-medium uppercase text-inherit">{t('contributions by')}</h3>
      <div className="flex flex-wrap gap-x-3 gap-y-2">
        {contributors?.map(
          (user, i) =>
            user &&
            (!props.showBots && isBot(user.id) ? null : (
              <Pill
                key={i}
                style={{
                  color:
                    props.textColor ||
                    (props.background && /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(props.background)
                      ? makeColorAccessible(props.background)
                      : undefined),
                  backgroundColor: props.background,
                }}
              >
                {user.name}
              </Pill>
            ))
        )}
      </div>
    </div>
  );
}

blockEditorFor(ProjectContributors, {
  label: 'Project Contributors',
  type: 'default.ProjectContributors',
  defaultProps: {
    textColor: '',
    background: '',
    showBots: false,
  },
  editor: {
    textColor: { label: 'Text color', type: 'color-field' },
    background: { label: 'Background color', type: 'color-field' },
    showBots: {
      label: 'Show bots',
      type: 'checkbox-field',
      inlineLabel: 'Show bots as contributors?',
    },
  },
  anyContext: ['project'],
  requiredContext: ['project'],
});
