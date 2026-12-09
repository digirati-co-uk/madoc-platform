import { ExportResourceTask } from '../../../../gateway/tasks/export-resource-task';
import { parseUrn } from '../../../../utility/parse-urn';

export type ExportRunPhase = 'queued' | 'exporting' | 'packaging' | 'ready' | 'partial' | 'failed';

/**
 * View of `task.state.exportRun` written by the export worker. Kept local so the UI does not depend on the
 * task typings for jobs created before the standard export existed.
 */
export interface ExportRunView {
  phase: ExportRunPhase;
  completed: number;
  total: number;
  failed: number;
  artifactReady: boolean;
  retryOf?: string;
}

const phases: ExportRunPhase[] = ['queued', 'exporting', 'packaging', 'ready', 'partial', 'failed'];

function toCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/** Returns the export run for new-style jobs, or undefined for legacy jobs. */
export function getExportRun(task: Pick<ExportResourceTask, 'state'>): ExportRunView | undefined {
  const run = (task.state as { exportRun?: Partial<ExportRunView> } | undefined)?.exportRun;
  if (!run || typeof run !== 'object' || !run.phase || !phases.includes(run.phase)) {
    return undefined;
  }
  return {
    phase: run.phase,
    completed: toCount(run.completed),
    total: toCount(run.total),
    failed: toCount(run.failed),
    artifactReady: !!run.artifactReady,
    retryOf: typeof run.retryOf === 'string' ? run.retryOf : undefined,
  };
}

export function isStandardExport(task: Pick<ExportResourceTask, 'parameters'>): boolean {
  return !!(task.parameters?.[0] as { standard?: unknown } | undefined)?.standard;
}

/** True while the worker may still change the task (used to drive polling). */
export function isExportRunActive(run: ExportRunView | undefined): boolean {
  return !!run && (run.phase === 'queued' || run.phase === 'exporting' || run.phase === 'packaging');
}

/** Project the export belongs to; the task subject is the project for top-level jobs. */
export function getExportProjectId(task: Pick<ExportResourceTask, 'subject' | 'parameters'>): number | undefined {
  const fromSubject = parseUrn<{ type: 'project'; id: number }>(task.subject);
  if (fromSubject && fromSubject.type === 'project') {
    return fromSubject.id;
  }
  const context = task.parameters?.[0]?.context;
  return context && context.type === 'project' ? context.id : undefined;
}

/** Plain-language explanation of where a run is, shown beside the phase badge. */
export function describeExportRun(run: ExportRunView): string {
  switch (run.phase) {
    case 'queued':
      return run.completed > 0
        ? `Waiting to resume the export. ${run.completed} of ${run.total} items are already processed.`
        : 'Waiting for a worker to pick this up. Only one export runs at a time for each site.';
    case 'exporting':
      return run.total > 0
        ? `Exporting resources: ${run.completed} of ${run.total} processed.`
        : 'Working out which resources to export.';
    case 'packaging':
      return 'All resources are processed. Building the download archive.';
    case 'ready':
      return 'The archive is ready to download.';
    case 'partial':
      return run.failed > 0
        ? `${run.failed} ${run.failed === 1 ? 'item' : 'items'} could not be exported. The archive holds everything else, and the error report lists what is missing.`
        : 'Some items could not be exported. The archive holds everything else.';
    case 'failed':
      return 'The export stopped before an archive was produced. You can retry it, and finished work is kept.';
  }
}

/** Percentage (0-100, whole numbers) for a count out of a total. */
export function percentOf(value: number, total: number): number {
  return total > 0 ? Math.min(100, Math.max(0, (value / total) * 100)) : 0;
}

/** Reason recorded on a failed task, if the worker stored one. */
export function getExportFailureReason(task: Pick<ExportResourceTask, 'state'>): string | undefined {
  const state = task.state as { error?: unknown; errorMessage?: unknown } | undefined;
  const reason = state?.errorMessage || state?.error;
  return typeof reason === 'string' && reason.trim() ? reason.trim() : undefined;
}

/** Newest first. Tasks without a timestamp sort last. */
export function sortExportTasks<T extends Pick<ExportResourceTask, 'created_at' | 'modified_at'>>(tasks: T[]): T[] {
  const time = (task: T) => {
    const value = task.created_at || task.modified_at;
    const parsed = value ? new Date(value).getTime() : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  };
  return [...tasks].sort((a, b) => time(b) - time(a));
}

export function visibleProjectExports(tasks: ExportResourceTask[]): ExportResourceTask[] {
  const replaced = new Set(tasks.map(task => getExportRun(task)?.retryOf));
  return sortExportTasks(tasks.filter(task => !(task.status === -1 && task.id && replaced.has(task.id))));
}

export const exportPhaseLabels: Record<ExportRunPhase, string> = {
  queued: 'Queued',
  exporting: 'Exporting',
  packaging: 'Packaging',
  ready: 'Ready',
  partial: 'Ready with errors',
  failed: 'Failed',
};
