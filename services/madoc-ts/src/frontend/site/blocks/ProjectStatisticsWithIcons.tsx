import React from 'react';
import { useTranslation } from 'react-i18next';
import { blockEditorFor } from '../../../extensions/page-blocks/block-editor-for';
import { useProject } from '../hooks/use-project';
import { useSiteConfiguration } from '../features/SiteConfigurationContext';
import CheckCircleIcon from '../../shared/icons/CheckCircleIcon';
import HourglassIcon from '../../shared/icons/HourglassIcon';
import PendingIcon from '../../shared/icons/PendingIcon';
import InProgressIcon from '../../shared/icons/InProgressIcon';

export function ProjectStatisticsWithIcons() {
  const { data: project } = useProject();
  const { t } = useTranslation();
  const {
    project: { hideStatistics },
  } = useSiteConfiguration();

  if (hideStatistics || !project) {
    return null;
  }

  const total = Object.values(project.statistics).reduce((sum, count) => sum + Math.max(0, count), 0);
  const stats = [
    { status: 0, label: t('Not started'), color: '#B05104', Icon: PendingIcon },
    { status: 1, label: t('In progress'), color: '#00D1B8', Icon: InProgressIcon },
    { status: 2, label: t('In review'), color: '#B08D04', Icon: HourglassIcon },
    { status: 3, label: t('Completed'), color: '#2BA30D', Icon: CheckCircleIcon },
  ] as const;

  return (
    <div className="grid w-full min-w-0 max-w-full grid-cols-2 gap-3 self-center py-4 sm:flex sm:w-fit sm:items-center sm:gap-[2em] sm:p-[1em]">
      {stats.map(({ status, label, color, Icon }) => {
        const count = Math.max(0, project.statistics[status] || 0);
        return (
          <div
            key={status}
            className="flex min-w-0 items-center justify-around gap-2 border border-[#999] bg-white p-2 text-center sm:gap-[1em] sm:p-[1em]"
            style={{ borderTop: `2px solid ${color}` }}
          >
            <Icon aria-hidden="true" className="size-8 shrink-0 fill-[#999] sm:size-[40px]" />
            <div className="min-w-0 leading-[2em] [overflow-wrap:anywhere]">
              <div className="text-[1.5em] font-semibold">{count}</div>
              <div className="text-[0.9em] text-black">{label}</div>
              <div className="text-[0.9em] text-[#6B6B6B]">{total === 0 ? 0 : Math.round((count / total) * 100)}%</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

blockEditorFor(ProjectStatisticsWithIcons, {
  type: 'default.ProjectStatisticsWithIcons',
  label: 'Project statistics (icons)',
  anyContext: ['project'],
  requiredContext: ['project'],
  editor: {},
});
