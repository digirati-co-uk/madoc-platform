import React, { useId, useState } from 'react';
import { useMutation, useQueryCache } from 'react-query';
import { useParams } from 'react-router-dom';
import { ErrorMessage } from '../../shared/callouts/ErrorMessage';
import { useApi } from '../../shared/hooks/use-api';
import { Button } from '../../shared/navigation/Button';
import { HrefLink } from '../../shared/utility/href-link';
import { ExportScopeField } from './standard-export-scope/export-scope-field';
import {
  ExportScope,
  getScopeLabel,
  getScopeProblem,
  getScopeSelection,
  WHOLE_PROJECT,
} from './standard-export-scope/scope';

export interface StandardProjectExportProps {
  /** Project to export. Defaults to the `id` route param (project pages). */
  projectId?: string | number;
  /** Export just this manifest from the project; hides the scope choice. */
  manifestId?: number;
  /** Called after a job has been queued so listings can refresh. */
  onCreated?: () => void;
  /** Where the queued export can be followed, shown after starting. */
  exportsHref?: string;
}

/** Export of a project using the standard preset: the whole project by default, or a narrower scope. */
export function StandardProjectExport({
  projectId: projectIdProp,
  manifestId,
  onCreated,
  exportsHref,
}: StandardProjectExportProps) {
  const params = useParams<{ id: string }>();
  const id = projectIdProp ?? params.id;
  const api = useApi();
  const cache = useQueryCache();
  const problemId = useId();
  const headingId = useId();
  const [includeContributions, setIncludeContributions] = useState(false);
  const [scope, setScope] = useState<ExportScope>(WHOLE_PROJECT);

  const selection = manifestId ? { manifestIds: [manifestId] } : getScopeSelection(scope);
  const isManifestExport = typeof manifestId === 'number';

  const [startExport, { status, error, data: created, reset }] = useMutation(
    async () => {
      if (!id || !selection) {
        throw new Error('Missing project or selection');
      }
      return api.createProjectExport(String(id), {
        label: isManifestExport
          ? `Standard export of manifest ${manifestId} in project ${id}`
          : getScopeLabel(id, scope),
        preset: 'standard-v1',
        includeContributions,
        ...selection,
      });
    },
    {
      onSuccess: async () => {
        // Task listings (project overview + this tab) share the `getTasks` query key.
        await cache.invalidateQueries('getTasks');
        onCreated?.();
      },
    }
  );

  const isLoading = status === 'loading';
  const problem = isManifestExport ? undefined : getScopeProblem(scope);
  const createdTaskId = created?.task?.id;

  // A new choice starts a new export; drop the previous result so it is not mistaken for this one.
  const changeScope = (next: ExportScope) => {
    reset();
    setScope(next);
  };

  return (
    <section
      aria-labelledby={headingId}
      className="mb-6 rounded-[5px] border border-[#cdcdcd] bg-white p-[1em] shadow-[0_4px_10px_0_rgba(0,0,0,0.06)]"
    >
      <h3 id={headingId} className="mt-0">
        Standard export
      </h3>
      <p className="text-[#555]">
        {isManifestExport
          ? 'Export this manifest from the selected project as a single archive with the standard layout. '
          : 'Export this project, or part of it, as a single archive with the standard layout. '}
        Large exports run in the background and the download appears in the exports list when it is ready.
      </p>
      {id && !isManifestExport ? (
        <ExportScopeField projectId={id} scope={scope} disabled={isLoading} onChange={changeScope} />
      ) : null}
      <label className="mb-4 flex items-start gap-2">
        <input
          type="checkbox"
          className="mt-1"
          checked={includeContributions}
          disabled={isLoading}
          onChange={e => {
            reset();
            setIncludeContributions(e.currentTarget.checked);
          }}
        />
        <span>
          Include contribution history
          <span className="block text-[0.9em] text-[#666]">
            Adds a CSV of approved field revisions. Contributor identities are omitted.
          </span>
        </span>
      </label>
      {status === 'error' ? (
        <ErrorMessage role="alert" className="mb-3">
          {error instanceof Error && error.message ? error.message : 'Could not start the export.'} Check the options
          and try again.
        </ErrorMessage>
      ) : null}
      {problem ? (
        <p id={problemId} className="mt-0 text-[0.9em] text-[#595959]">
          {problem}
        </p>
      ) : null}
      <Button
        $primary
        type="button"
        disabled={isLoading || !id || !selection}
        aria-describedby={problem ? problemId : undefined}
        onClick={() => startExport()}
      >
        {isLoading ? 'Starting export…' : 'Start standard export'}
      </Button>
      {status === 'success' ? (
        <p role="status" className="mb-0 mt-3">
          Export queued.{' '}
          {exportsHref ? (
            <HrefLink href={exportsHref}>View project exports</HrefLink>
          ) : createdTaskId ? (
            <>
              Progress shows in the exports list below, or{' '}
              <HrefLink href={`/tasks/${createdTaskId}`}>open the task</HrefLink>.
            </>
          ) : (
            'It will appear below shortly.'
          )}
        </p>
      ) : null}
    </section>
  );
}
