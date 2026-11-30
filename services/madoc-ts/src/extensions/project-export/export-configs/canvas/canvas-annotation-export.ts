import { parseUrn } from '../../../../utility/parse-urn';
import { ExportFile } from '../../server-export';
import { ExportConfig } from '../../types';

export const canvasAnnotationExport: ExportConfig = {
  type: 'canvas-annotation-export',
  metadata: {
    label: { en: ['Canvas annotation export'] },
    description: { en: ['Export capture models as annotations'] },
    filePatterns: [
      // Make this work...
      // - project_id would make multiple file patterns
      // - uuid would be a placeholder.
      // - format would come from config
      `/manifests/{manifest}/annotations/{project_id}/{format}/{canvas}.json`,
    ],
  },
  supportedTypes: ['canvas'],
  supportedContexts: ['project_id'],
  configuration: {
    filePerProject: false,
    defaultValues: {
      format: 'w3c-annotation',
    },
    editor: {
      project_id: {
        type: 'hidden',
      } as any,
      format: {
        label: 'Format',
        type: 'dropdown-field',
        options: [
          { value: 'w3c-annotation', text: 'w3c-annotation' },
          { value: 'open-annotation', text: 'open-annotation' },
          { value: 'w3c-annotation-pages', text: 'w3c-annotation-pages' },
        ],
      } as any,
    },
  },
  hookConfig(subject, options, config) {
    if (config && options.subjectParent && options.subjectParent.type === 'manifest') {
      const editor = config.editor as any;
      return {
        ...config,
        editor: {
          ...((editor as any) || {}),
          project_id: {
            type: 'autocomplete-field',
            label: 'Project',
            dataSource: `madoc-api://iiif/manifests/${options.subjectParent.id}/projects-autocomplete?all=true`,
            requestInitial: true,
            outputIdAsString: true,
            clearable: true,
          },
        },
      };
    }
  },

  async exportData(subject, options) {
    const selection = options.config?.project_id;
    const uri = typeof selection === 'string' ? selection : selection?.uri;
    const project = uri ? parseUrn(uri) : undefined;
    const projectId =
      project?.type === 'project' ? project.id : options.context?.type === 'project' ? options.context.id : undefined;
    const format = options.config?.format || 'w3c-annotation';

    const resp = await options.api.getSiteCanvasPublishedModels(subject.id, {
      project_id: projectId,
      format,
      include_image_regions: format === 'w3c-annotation' || undefined,
      include_unlocated: options.config?.include_unlocated || undefined,
    });

    return [
      ExportFile.json(
        resp,
        `/manifests/${options.subjectParent?.id}/annotations/${projectId || 'unknown'}/${format}/${subject.id}.json`,
        true
      ),
    ];
  },
};
