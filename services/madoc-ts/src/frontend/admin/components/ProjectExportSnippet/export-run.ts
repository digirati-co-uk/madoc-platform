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

export const exportPhaseLabels: Record<ExportRunPhase, string> = {
  queued: 'Queued',
  exporting: 'Exporting',
  packaging: 'Packaging',
  ready: 'Ready',
  partial: 'Ready with errors',
  failed: 'Failed',
};
