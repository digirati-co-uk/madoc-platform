import { ProjectConfigContributions, ProjectConfigTemplate } from '../../../shared/configuration/site-config';

interface Option {
  value: string;
  label: string;
}

export interface ContributionField {
  path: string;
  label: string;
  description?: string;
  kind: 'toggle' | 'select' | 'text' | 'color';
  options?: Option[];
  defaultValue?: string | boolean;
  inverted?: boolean;
  numeric?: 'number-or-off' | 'string';
  visibleWhen?: (read: (path: string) => unknown) => boolean;
}

interface TemplateOption {
  value: string;
  label?: string;
  text?: string;
  description?: string;
}

interface TemplateField {
  type: string;
  label: string;
  description?: string;
  defaultValue?: string | boolean;
  options?: TemplateOption[];
}

function readFields(template: ProjectConfigTemplate): ContributionField[] {
  return Object.entries(template).flatMap<ContributionField>(([path, value]) => {
    const field = value as TemplateField;
    if (field.type === 'checkbox-list-field') {
      return (field.options || []).map(option => ({
        path: `${path}.${option.value}`,
        label: option.label || option.value,
        description: option.description,
        kind: 'toggle',
      }));
    }
    return [
      {
        path,
        label: field.label,
        description: field.description,
        kind:
          field.type === 'checkbox-field'
            ? 'toggle'
            : field.type === 'dropdown-field'
              ? 'select'
              : field.type === 'color-field'
                ? 'color'
                : 'text',
        defaultValue: field.defaultValue,
        options: field.options?.map(option => ({
          value: option.value,
          label: option.text || option.label || option.value,
        })),
      },
    ];
  });
}

export function contributionSettingsGroups(template: ProjectConfigTemplate) {
  const fields = readFields(template);
  const field = (path: string) => fields.find(field => field.path === path);
  const select = (...paths: string[]) => paths.map(field).filter((field): field is ContributionField => !!field);
  const numeric = (path: string, format: NonNullable<ContributionField['numeric']>, description?: string) =>
    select(path).map(field => ({ ...field, numeric: format, description: description ?? field.description }));
  const visibility = readFields(ProjectConfigContributions).filter(field => /^(model|canvas)PageShow/.test(field.path));
  const save = field('modelPageOptions.disableSaveForLater');
  const beside = field('submissionOptions.showSaveForLaterAlongsideSubmit');

  return [
    { title: 'Contribution rules', fields: select('contributionMode', 'claimGranularity') },
    {
      title: 'Resource submissions',
      fields: [
        ...numeric('maxContributionsPerResource', 'number-or-off', 'Leave blank for no contributor limit.'),
        ...select('preventMultipleUserSubmissionsPerResource', 'forkMode'),
      ],
    },
    {
      title: 'Assigning canvases',
      fields: [
        ...fields.filter(field => field.path.startsWith('assigningCanvas.')),
        ...select('randomCanvas', 'preventCanvasClaimRelease'),
      ],
    },
    {
      title: 'Contribution panel',
      fields: [
        ...select('defaultEditorOrientation', 'defaultPolygonTool'),
        ...fields.filter(field => field.path.startsWith('modelPageOptions.') && field !== save),
        ...fields.filter(field => field.path.startsWith('tabular')),
        ...(save
          ? [
              {
                ...save,
                label: 'Show Save for later',
                description: 'Allow contributors to explicitly save a draft.',
                inverted: true,
              },
            ]
          : []),
        ...(beside
          ? [
              {
                ...beside,
                label: 'Also show Save for later beside Submit',
                description:
                  'In the standard editor with submission preview, also put the draft button in the editor toolbar.',
                visibleWhen: (read: (path: string) => unknown) =>
                  !read('modelPageOptions.disableSaveForLater') && !read('submissionOptions.disablePreview'),
              },
            ]
          : []),
      ],
    },
    {
      title: 'Contribution time',
      fields: [
        ...numeric(
          'contributionWarningTime',
          'number-or-off',
          'Seconds before showing a warning. Leave blank for no warning.'
        ),
        ...numeric('shortExpiryTime', 'string'),
        ...numeric('longExpiryTime', 'string'),
      ],
    },
    {
      title: 'Submission process',
      fields: [
        ...fields.filter(field => field.path.startsWith('submissionOptions.') && field !== beside),
        ...select('showRandomManifestAfterSubmission'),
      ],
    },
    { title: 'Visibility of annotations and document regions', fields: visibility },
  ];
}
