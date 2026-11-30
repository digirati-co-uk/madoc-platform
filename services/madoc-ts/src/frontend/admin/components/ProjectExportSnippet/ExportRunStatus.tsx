import React from 'react';
import { ExportRunPhase, ExportRunView, describeExportRun, exportPhaseLabels, percentOf } from './export-run';

const phaseBadgeClass: Record<ExportRunPhase, string> = {
  queued: 'bg-gray-200 text-gray-800',
  exporting: 'bg-blue-100 text-blue-900',
  packaging: 'bg-indigo-100 text-indigo-900',
  ready: 'bg-green-100 text-green-900',
  partial: 'bg-amber-100 text-amber-900',
  failed: 'bg-red-100 text-red-900',
};

interface ExportRunStatusProps {
  run: ExportRunView;
  /** Compact spacing for lists; text stays readable. */
  small?: boolean;
}

function isWorking(phase: ExportRunPhase) {
  return phase === 'queued' || phase === 'exporting' || phase === 'packaging';
}

export function ExportRunStatus({ run, small }: ExportRunStatusProps) {
  const succeeded = Math.max(0, run.completed - run.failed);
  const hasTotal = run.total > 0;
  const showBar = run.phase !== 'failed' && (hasTotal || isWorking(run.phase));
  // Before a total is known the bar can only say "something is happening".
  const indeterminate = !hasTotal && isWorking(run.phase);
  const progressText = hasTotal
    ? `${run.completed} of ${run.total} processed${run.failed > 0 ? `, ${run.failed} failed` : ''}`
    : exportPhaseLabels[run.phase];

  return (
    <div className="text-[0.9em]" data-export-phase={run.phase}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span
          className={`inline-block rounded px-2 py-0.5 text-[0.9em] font-medium ${phaseBadgeClass[run.phase]}`}
          role="status"
        >
          {exportPhaseLabels[run.phase]}
        </span>
        {hasTotal ? (
          <span className="text-gray-700">
            {run.completed} of {run.total} processed
          </span>
        ) : null}
        {run.failed > 0 ? <span className="font-medium text-red-800">{run.failed} failed</span> : null}
      </div>
      {showBar ? (
        <div
          className={`flex h-3 overflow-hidden rounded-[3px] bg-gray-200 ${small ? 'my-1.5' : 'my-2'}`}
          role="progressbar"
          aria-label="Export progress"
          aria-valuemin={0}
          aria-valuemax={hasTotal ? run.total : undefined}
          aria-valuenow={indeterminate ? undefined : run.completed}
          aria-valuetext={progressText}
        >
          {indeterminate ? (
            <div className="h-full w-1/3 animate-pulse bg-gray-400 motion-reduce:animate-none" />
          ) : (
            <>
              <div
                className="bg-green-700 transition-[width] motion-reduce:transition-none"
                style={{ width: `${percentOf(succeeded, run.total)}%` }}
              />
              <div
                className="bg-red-700 transition-[width] motion-reduce:transition-none"
                style={{ width: `${percentOf(run.failed, run.total)}%` }}
              />
            </>
          )}
        </div>
      ) : null}
      <p className="m-0 mt-1 text-[0.95em] text-gray-700">{describeExportRun(run)}</p>
    </div>
  );
}
