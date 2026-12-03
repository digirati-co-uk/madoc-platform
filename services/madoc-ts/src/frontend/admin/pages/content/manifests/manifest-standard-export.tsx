import { getValue } from '@iiif/helpers/i18n';
import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useData } from '../../../../shared/hooks/use-data';
import { StandardProjectExport } from '../../../features/standard-project-export';
import { ManifestProjects } from './manifest-projects';

/** Standard export of this manifest, run through one of the projects it belongs to. */
export function ManifestStandardExport() {
  const params = useParams<{ id: string }>();
  const manifestId = Number(params.id);
  const { data, isLoading, isError } = useData(ManifestProjects);
  const [chosenId, setChosenId] = useState<number | undefined>();

  const projects = data?.projects || [];
  // A single project needs no choice.
  const projectId = chosenId ?? (projects.length === 1 ? projects[0].id : undefined);

  if (isError) {
    return (
      <p className="text-red-800" role="alert">
        Could not load the projects for this manifest, so Standard export is unavailable. Reload to try again.
      </p>
    );
  }

  if (isLoading || !data) {
    return (
      <p className="text-[#555]" role="status">
        Checking which projects include this manifest…
      </p>
    );
  }

  if (!projects.length) {
    return (
      <p className="text-[#555]">
        Standard export runs through a project. Add this manifest to a project to export it this way.
      </p>
    );
  }

  return (
    <div className="mb-6">
      {projects.length > 1 ? (
        <label className="mb-3 flex flex-wrap items-center gap-2">
          <span className="font-medium">Export from project</span>
          <select
            className="max-w-full rounded-[3px] border border-[#8a8a8a] px-2 py-1"
            value={projectId ?? ''}
            onChange={e => setChosenId(e.currentTarget.value ? Number(e.currentTarget.value) : undefined)}
          >
            <option value="">Choose a project…</option>
            {projects.map(project => (
              <option key={project.id} value={project.id}>
                {getValue(project.label) || `Project ${project.id}`}
              </option>
            ))}
          </select>
          {projectId ? null : (
            <span className="basis-full text-[0.9em] text-[#595959]">
              This manifest is in {projects.length} projects. Choose the one the export should run through.
            </span>
          )}
        </label>
      ) : null}
      {projectId ? (
        <StandardProjectExport
          // Resets the include-contributions choice and any status when the project changes.
          key={projectId}
          projectId={projectId}
          manifestId={manifestId}
          exportsHref={`/projects/${projectId}/export`}
        />
      ) : null}
    </div>
  );
}
