import React from 'react';
import { ExportRunPhase, ExportRunView, exportPhaseLabels } from './export-run';

const phaseBadgeClass: Record<ExportRunPhase, string> = {
  queued: 'bg-gray-200 text-gray-700',
  exporting: 'bg-blue-100 text-blue-800',
  packaging: 'bg-indigo-100 text-indigo-800',
  ready: 'bg-green-100 text-green-800',
  partial: 'bg-amber-100 text-amber-800',
  failed: 'bg-red-100 text-red-800',
};

interface ExportRunStatusProps {
  run: ExportRunView;
  small?: boolean;
}

function percent(value: number, total: number): number {
  return total > 0 ? Math.min(100, (value / total) * 100) : 0;
}

export function ExportRunStatus({ run, small }: ExportRunStatusProps) {
  const succeeded = Math.max(0, run.completed - run.failed);
  const showProgress = run.total > 0 && run.phase !== 'failed';

  return (
    <div className={small ? 'text-[0.5em]' : 'text-[0.9em]'} data-export-phase={run.phase}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-block rounded px-2 py-0.5 text-[0.85em] font-medium ${phaseBadgeClass[run.phase]}`}>
          {exportPhaseLabels[run.phase]}
        </span>
        {run.total > 0 ? (
          <span className="text-gray-600">
            {run.completed} of {run.total} completed
          </span>
        ) : null}
        {run.failed > 0 ? <span className="text-red-700">{run.failed} failed</span> : null}
      </div>
      {showProgress ? (
        <div
          className="my-2 flex h-[1.4em] overflow-hidden rounded-[3px] bg-gray-200"
          role="progressbar"
          aria-label="Export progress"
          aria-valuemin={0}
          aria-valuemax={run.total}
          aria-valuenow={run.completed}
        >
          <div className="bg-green-600 transition-[width]" style={{ width: `${percent(succeeded, run.total)}%` }} />
          <div className="bg-red-600 transition-[width]" style={{ width: `${percent(run.failed, run.total)}%` }} />
        </div>
      ) : null}
    </div>
  );
}
