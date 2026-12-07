import React, { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ExportConfig, SupportedExportResource } from '../../../../../extensions/project-export/types';
import {
  manifestCsvContributionsExport,
  resetManifestCsvProjectConfiguration,
} from '../../../../../extensions/project-export/export-configs/manifest/manifest-csv-contributions-export';
import { EditShorthandCaptureModel } from '../../../../shared/capture-models/EditorShorthandCaptureModel';
import { EditorSlots } from '../../../../shared/capture-models/new/components/EditorSlots';
import { FilePreview } from '../../../../shared/components/FilePreview';
import { RichSelectionGrid } from '../../../../shared/components/RichSelectionGrid';
import { useApi } from '../../../../shared/hooks/use-api';
import { useData, usePaginatedData } from '../../../../shared/hooks/use-data';
import { useExportResourcePreview } from '../../../../shared/hooks/use-export-resource-preview';
import { useExportResources } from '../../../../shared/hooks/use-export-resources';
import { useProjectExports } from '../../../../shared/hooks/use-project-exports';
import { Pagination } from '../../../molecules/Pagination';
import { ManifestCanvases } from './manifest-canvases';
import { ManifestProjects } from './manifest-projects';
import { ManifestStandardExport } from './manifest-standard-export';

export function ManifestExport() {
  const api = useApi();
  const params = useParams();
  const { resolvedData: data } = usePaginatedData(ManifestCanvases);
  const { data: allProjectsData } = useData(ManifestProjects);
  const manifestOptions = useProjectExports('manifest');
  const canvasOptions = useProjectExports('canvas');
  const [config, setConfig] = useState<any>();
  const [selectedType, setSelected] = useState<string>('');
  const isContributionsCsv = selectedType === manifestCsvContributionsExport.type;
  const subjects: SupportedExportResource[] = data?.manifest.items.map(r => ({ id: r.id, type: 'canvas' })) || [];
  const [expectedCanvasFiles, selectedCanvas] = useExportResources(selectedType, {
    subjects,
    subjectsType: 'canvas',
    subjectParent: data ? { id: data.manifest.id, type: 'manifest' } : undefined,
    allProjects: allProjectsData?.projects.map(p => p.id),
    config,
  });
  const [{ data: manifestData, isLoading: manifestLoading }, selectedManifest, expectedManifestFiles] =
    useExportResourcePreview(selectedType, {
      subject: { id: Number(params.id), type: 'manifest' },
      config,
    });
  const selected = selectedManifest || selectedCanvas;
  const editorConfig = useMemo<ExportConfig['configuration'] | undefined>(() => {
    if (selected?.hookConfig) {
      const hooked = selected.hookConfig(
        { id: Number(params.id), type: selectedManifest ? 'manifest' : 'canvas' },
        {
          config,
          api,
          subjectParent: { id: Number(params.id), type: 'manifest' },
        },
        selected?.configuration
      );
      if (hooked) {
        return hooked;
      }
    }

    return selected?.configuration;
  }, [api, config, params.id, selected, selectedManifest]);

  return (
    <div>
      <h2>Export from a project</h2>
      <ManifestStandardExport />
      <h2>Manifest and canvas formats</h2>
      <p className="text-[#555]">
        Pick a format to preview the files it produces and download them one at a time. Use Standard export above for a
        complete archive.
      </p>
      <RichSelectionGrid
        selected={[selectedType]}
        onSelect={id => {
          setSelected(id);
          setConfig(
            [...manifestOptions, ...canvasOptions].find(item => item.type === id)?.configuration?.defaultValues
          );
        }}
        items={[...manifestOptions, ...canvasOptions].map(item => ({
          id: item.type,
          label: item.metadata.label,
          description: item.metadata.description,
        }))}
      />

      {selected && selected.configuration && editorConfig ? (
        <EditShorthandCaptureModel
          key={`${selectedType}-${typeof config?.project_id === 'string' ? config.project_id : config?.project_id?.uri || ''}`}
          // Update reads the current revision and can follow a field selection immediately.
          immediateFieldUpdates={isContributionsCsv}
          data={config || selected?.configuration?.defaultValues}
          template={editorConfig.editor}
          onSave={newData =>
            setConfig(isContributionsCsv ? resetManifestCsvProjectConfiguration(config, newData) : newData)
          }
          saveLabel="Update"
          // fullDocument={!!document}
          keepExtraFields
        >
          <EditorSlots.TopLevelEditor />
        </EditShorthandCaptureModel>
      ) : null}

      {!selectedType ? <p className="text-[#555]">Choose a format to preview its files.</p> : null}
      {selectedManifest && manifestLoading ? (
        <p role="status" className="text-[#555]">
          Preparing preview…
        </p>
      ) : null}

      {expectedManifestFiles && expectedManifestFiles.length ? (
        <div>
          {manifestData ? (
            <div style={{ marginTop: 10 }}>
              {manifestData.map(file => (
                <FilePreview key={file.path} fileName={file.path}>
                  {file.content}
                </FilePreview>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {expectedCanvasFiles && expectedCanvasFiles.length ? (
        <div style={{ marginTop: 10 }}>
          {data?.pagination.totalPages !== 1 ? (
            <Pagination
              page={data ? data.pagination.page : 1}
              totalPages={data ? data.pagination.totalPages : 1}
              stale={!data}
            />
          ) : null}
          {expectedCanvasFiles.map(file => (
            <FilePreview
              key={file.path}
              fileName={file.path}
              lazyLoad={() =>
                selected &&
                selected
                  .exportData(file.subject, {
                    subjectParent: { id: data?.manifest.id || 0, type: 'manifest' },
                    api,
                    config,
                  })
                  .catch(() => [])
                  .then(r => r?.find(item => item.path === file.path)?.content)
              }
            />
          ))}
          {data?.pagination.totalPages !== 1 ? (
            <Pagination
              page={data ? data.pagination.page : 1}
              totalPages={data ? data.pagination.totalPages : 1}
              stale={!data}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
