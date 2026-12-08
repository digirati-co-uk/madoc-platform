import type { ReviewerPoolConfig } from '../../features/reviewer-picker/ReviewerPoolPicker';
import {
  ProjectConfigContributions,
  ProjectConfigContributionsTabular,
} from '../../../shared/configuration/site-config';
import {
  contributionSettingsGroups,
  type ContributionField,
} from '../../features/contribution-settings/contribution-fields';

export type SettingsStore = 'details' | 'system' | 'project' | 'locale';

/** Where a group's settings apply. Shown to the administrator on every group. */
export type SettingsScope = 'site' | 'project-default';

export const SCOPE_LABELS: Record<SettingsScope, { label: string; explanation: string }> = {
  site: { label: 'Site setting', explanation: 'Applies across this site.' },
  'project-default': {
    label: 'Project default',
    explanation: 'Applies unless a project overrides this setting.',
  },
};

export const PROJECT_DEFAULTS_NOTICE =
  'These defaults apply wherever a project has no override. Changing a default can affect existing projects that inherit it.';

export interface SettingsBinding {
  store: SettingsStore;
  /** Dot path within the store. For `project` this is the path in the version 2 project configuration. */
  path: string;
}

export interface SettingsChoiceOption {
  value: string;
  label: string;
  set: Array<SettingsBinding & { value: unknown }>;
}

export type SettingsValues = Record<string, unknown>;

interface SettingsFieldBase {
  /** Unique within the settings area. Used as the form key and anchor. */
  id: string;
  label: string;
  help?: string;
  /** Specialist options are tucked into an Advanced disclosure at the bottom of the group/page. */
  advanced?: boolean;
  /** Hide the field when this returns false, e.g. a dependent control. */
  visibleWhen?: (values: SettingsValues) => boolean;
  /** Only relevant to tabular projects. Shown for every project at site level, where there is no project to ask. */
  tabularOnly?: boolean;
  standardOnly?: boolean;
  /** Keep this setting pinned until the administrator explicitly resets it. */
  explicitOverride?: boolean;
}

export type SettingsField =
  | (SettingsFieldBase & {
      kind: 'toggle';
      binding: SettingsBinding;
      /** The stored value is the opposite of the displayed one, so a "Hide X" setting reads "Show X". */
      invert?: boolean;
      defaultValue?: boolean;
    })
  | (SettingsFieldBase & {
      kind: 'text' | 'textarea' | 'number' | 'color';
      binding: SettingsBinding;
      placeholder?: string;
      readOnly?: boolean;
      /** Textareas: set in a monospace face, for markup. */
      monospace?: boolean;
    })
  | (SettingsFieldBase & {
      kind: 'select';
      binding: SettingsBinding;
      options: Array<{ value: string; label: string }>;
      defaultValue?: string;
    })
  | (SettingsFieldBase & {
      kind: 'choice';
      options: SettingsChoiceOption[];
    })
  | (SettingsFieldBase & {
      kind: 'reviewer-pool';
      binding: SettingsBinding;
      legacyBinding: SettingsBinding;
    })
  | (SettingsFieldBase & {
      kind: 'languages';
    });

export interface SettingsLink {
  label: string;
  href: string;
  description?: string;
  globalAdminOnly?: boolean;
  /** Short title for this child page in the settings menu. */
  menuLabel?: string;
}

export interface SettingsGroup {
  id: string;
  title: string;
  scope: SettingsScope;
  description?: string;
  fields?: SettingsField[];
  /** Render the whole group inside an Advanced disclosure. */
  advanced?: boolean;
  /** Show a live preview beside the fields. */
  preview?: 'auth-messages';
  /** Dedicated screens that stay separate: detail editors, ongoing management and operational tools. */
  links?: SettingsLink[];
}

export interface SettingsPageDefinition {
  id: string;
  title: string;
  description: string;
  groups: SettingsGroup[];
  /** Adds an "On this page" list for long pages. */
  showContents?: boolean;
}

const project = (path: string): SettingsBinding => ({ store: 'project', path });
const system = (path: string): SettingsBinding => ({ store: 'system', path });

function positive(
  id: string,
  label: string,
  path: string,
  extra: Partial<Omit<Extract<SettingsField, { kind: 'toggle' }>, 'kind' | 'id' | 'label' | 'binding' | 'invert'>> = {}
): SettingsField {
  return { kind: 'toggle', id, label, binding: project(path), invert: true, ...extra };
}

function toggle(
  id: string,
  label: string,
  path: string,
  extra: Partial<Omit<Extract<SettingsField, { kind: 'toggle' }>, 'kind' | 'id' | 'label' | 'binding'>> = {}
): SettingsField {
  return { kind: 'toggle', id, label, binding: project(path), ...extra };
}

const ANNOTATION_VISIBILITY = [
  { value: 'when-open', label: 'Show when the panel is open' },
  { value: 'highlighted', label: 'Only show if highlighted' },
  { value: 'always', label: 'Always show' },
];

const PANEL_DEFINITIONS: SettingsPageDefinition[] = [
  {
    id: 'general',
    title: 'General',
    description: 'Name your site, decide who can see it, and choose its languages.',
    showContents: true,
    groups: [
      {
        id: 'site-details',
        title: 'Site details',
        scope: 'site',
        fields: [
          { kind: 'text', id: 'details.title', label: 'Site title', binding: { store: 'details', path: 'title' } },
          {
            kind: 'text',
            id: 'details.summary',
            label: 'Summary',
            binding: { store: 'details', path: 'summary' },
          },
          {
            kind: 'text',
            id: 'details.slug',
            label: 'Site slug',
            help: 'The slug is part of the site address and cannot be changed here.',
            binding: { store: 'details', path: 'slug' },
            readOnly: true,
          },
        ],
      },
      {
        id: 'visibility',
        title: 'Visibility',
        scope: 'site',
        fields: [
          {
            kind: 'toggle',
            id: 'details.is_public',
            label: 'Make this a public site',
            help: 'Public sites can be viewed by anyone. Turn this off to limit the site to signed-in members.',
            binding: { store: 'details', path: 'is_public' },
          },
        ],
      },
      {
        id: 'languages',
        title: 'Languages',
        scope: 'site',
        description: 'Interface languages translate site text. Content languages are offered when editing content.',
        fields: [{ kind: 'languages', id: 'locale.languages', label: 'Languages' }],
        links: [
          {
            label: 'Edit translations',
            href: '/i18n',
            menuLabel: 'Translations',
            description: 'Change the wording of the interface in each language',
          },
        ],
      },
    ],
  },
  {
    id: 'appearance',
    title: 'Appearance',
    description: 'Theme, navigation and how project, manifest and image pages look.',
    showContents: true,
    groups: [
      {
        id: 'theme',
        title: 'Theme & colours',
        scope: 'site',
        fields: [
          {
            kind: 'color',
            id: 'system.accentColor',
            label: 'Accent colour',
            binding: system('accentColor'),
          },
        ],
        links: [
          {
            label: 'Choose a theme',
            href: '/system/themes',
            menuLabel: 'Themes',
            description: 'Colours, fonts and branding',
            globalAdminOnly: true,
          },
          { label: 'Manage plugins', href: '/system/plugins', menuLabel: 'Plugins', globalAdminOnly: true },
        ],
      },
      {
        id: 'navigation',
        title: 'Site navigation',
        scope: 'project-default',
        fields: [
          positive('nav.siteTitle', 'Show the site title', 'headerOptions.hideSiteTitle'),
          positive('nav.projects', 'Show the projects link', 'headerOptions.hideProjectsLink'),
          positive('nav.collections', 'Show the collections link', 'headerOptions.hideCollectionsLink'),
          positive('nav.dashboard', 'Show the dashboard link', 'headerOptions.hideDashboardLink'),
          positive('nav.pages', 'Show the page navigation links', 'headerOptions.hidePageNavLinks'),
          positive('nav.search', 'Show the search bar', 'headerOptions.hideSearchBar'),
        ],
      },
      {
        id: 'footer',
        title: 'Footer',
        scope: 'site',
        fields: [
          {
            kind: 'toggle',
            id: 'system.footerLinksInNewTab',
            label: 'Open footer links in a new tab',
            binding: system('footerLinksInNewTab'),
          },
        ],
      },
      {
        id: 'project-pages',
        title: 'Project pages',
        scope: 'project-default',
        fields: [
          positive('projectPage.statistics', 'Show project statistics', 'projectPageOptions.hideStatistics'),
          positive(
            'projectPage.collections',
            'Show the list of collections',
            'projectPageOptions.hideProjectCollectionNavigation'
          ),
          positive(
            'projectPage.manifests',
            'Show the list of manifests',
            'projectPageOptions.hideProjectManifestNavigation'
          ),
          positive(
            'projectPage.startContributing',
            'Show the start contributing button',
            'projectPageOptions.hideStartContributing'
          ),
          positive('projectPage.search', 'Show the search button', 'projectPageOptions.hideSearchButton'),
          positive(
            'projectPage.randomManifest',
            'Show the go to random manifest button',
            'projectPageOptions.hideRandomManifest'
          ),
          positive(
            'projectPage.randomCanvas',
            'Show the go to random image button',
            'projectPageOptions.hideRandomCanvas'
          ),
          positive('projectPage.theseus', 'Show the open in Theseus button', 'projectPageOptions.hideOpenInTheseus'),
        ],
      },
      {
        id: 'manifest-pages',
        title: 'Manifest & image pages',
        scope: 'project-default',
        fields: [
          {
            kind: 'choice',
            id: 'viewer',
            label: 'Image viewer',
            help: 'The viewer used on image pages. Page blocks can still override this on individual pages.',
            options: [
              {
                value: 'default',
                label: 'Default viewer',
                set: [
                  { ...project('canvasPageOptions.miradorCanvasPage'), value: false },
                  { ...project('canvasPageOptions.universalViewerCanvasPage'), value: false },
                ],
              },
              {
                value: 'mirador',
                label: 'Mirador',
                set: [
                  { ...project('canvasPageOptions.miradorCanvasPage'), value: true },
                  { ...project('canvasPageOptions.universalViewerCanvasPage'), value: false },
                ],
              },
              {
                value: 'universal-viewer',
                label: 'Universal Viewer',
                set: [
                  { ...project('canvasPageOptions.miradorCanvasPage'), value: false },
                  { ...project('canvasPageOptions.universalViewerCanvasPage'), value: true },
                ],
              },
            ],
          },
          {
            kind: 'color',
            id: 'viewer.background',
            label: 'Viewer background',
            binding: project('atlasBackground'),
          },
          positive(
            'canvasPage.thumbnails',
            'Show thumbnail navigation',
            'canvasPageOptions.hideCanvasThumbnailNavigation'
          ),
          positive(
            'manifestPage.metadata',
            'Show manifest metadata',
            'manifestPageOptions.hideManifestMetadataOnCanvas'
          ),
          positive(
            'manifestPage.thumbnailList',
            'Show the list of manifest thumbnails',
            'manifestPageOptions.skipManifestListingPage'
          ),
          positive(
            'manifestPage.canvasLabels',
            'Show image labels in the thumbnail list',
            'manifestPageOptions.hideCanvasLabels'
          ),
          positive('manifestPage.filter', 'Show image filtering', 'manifestPageOptions.hideFilterImages'),
          toggle(
            'manifestPage.direct',
            'Go straight to the contribution page from a manifest',
            'manifestPageOptions.directModelPage'
          ),
          toggle('manifestPage.covered', 'Crop thumbnails to fill their frame', 'manifestPageOptions.coveredImages'),
          toggle('manifestPage.rectangular', 'Use rectangular thumbnails', 'manifestPageOptions.rectangularImages'),
          positive(
            'manifestPage.startContributing',
            'Show the start contributing button',
            'manifestPageOptions.hideStartContributing'
          ),
          positive('manifestPage.mirador', 'Show the open in Mirador button', 'manifestPageOptions.hideOpenInMirador'),
          positive('manifestPage.theseus', 'Show the open in Theseus button', 'manifestPageOptions.hideOpenInTheseus'),
          positive('manifestPage.search', 'Show the search button', 'manifestPageOptions.hideSearchButton'),
          positive(
            'manifestPage.randomCanvas',
            'Show the go to random image button',
            'manifestPageOptions.hideRandomCanvas'
          ),
          positive('manifestPage.pdf', 'Show the generate PDF button', 'manifestPageOptions.hideGeneratePDF'),
          toggle('manifestPage.iiifLogo', 'Show the IIIF drag and drop logo', 'manifestPageOptions.showIIIFLogo'),
          {
            kind: 'select',
            id: 'canvasPage.annotations',
            label: 'Annotations on public image pages',
            binding: project('canvasPageShowAnnotations'),
            options: ANNOTATION_VISIBILITY,
            defaultValue: 'when-open',
          },
          {
            kind: 'select',
            id: 'canvasPage.document',
            label: 'Document regions on public image pages',
            binding: project('canvasPageShowDocument'),
            options: ANNOTATION_VISIBILITY,
            defaultValue: 'when-open',
            advanced: true,
          },
        ],
      },
    ],
  },
  {
    id: 'access',
    title: 'Access & community',
    description: 'Who can join, how they sign in, and what they agree to.',
    showContents: true,
    groups: [
      {
        id: 'registration',
        title: 'Registration',
        scope: 'site',
        description: 'Registration policy is managed for the whole installation.',
        links: [
          { label: 'Registration policy', href: '/global/config', globalAdminOnly: true },
          {
            label: 'Invitations',
            href: '/site/invitations',
            menuLabel: 'Invitations',
            description: 'Invite people and set their role',
          },
        ],
      },
      {
        id: 'permissions',
        title: 'Users & permissions',
        scope: 'site',
        links: [
          { label: 'Manage site users and permissions', href: '/site/permissions', menuLabel: 'Users & permissions' },
        ],
      },
      {
        id: 'auth-messages',
        title: 'Login & registration messages',
        scope: 'site',
        preview: 'auth-messages',
        description: 'HTML is allowed. The preview updates as you type.',
        fields: [
          {
            kind: 'textarea',
            id: 'system.loginHeader',
            label: 'Above the login form',
            binding: system('loginHeader'),
            monospace: true,
          },
          {
            kind: 'textarea',
            id: 'system.loginFooter',
            label: 'Below the login form',
            binding: system('loginFooter'),
            monospace: true,
          },
          {
            kind: 'textarea',
            id: 'system.registerHeader',
            label: 'Above the registration form',
            binding: system('registerHeader'),
            monospace: true,
          },
          {
            kind: 'textarea',
            id: 'system.registerFooter',
            label: 'Below the registration form',
            binding: system('registerFooter'),
            monospace: true,
          },
        ],
      },
      {
        id: 'terms',
        title: 'Terms & conditions',
        scope: 'site',
        description: 'What contributors agree to before taking part.',
        links: [
          {
            label: 'Edit terms and conditions',
            href: '/configure/site/terms-and-conditions',
            menuLabel: 'Terms and conditions',
          },
          { label: 'View previous versions', href: '/configure/site/terms-and-conditions/list' },
        ],
      },
      {
        id: 'badges',
        title: 'Badges',
        scope: 'site',
        description: 'Recognise contributors for their work.',
        links: [{ label: 'Manage badges', href: '/configure/site/badges', menuLabel: 'Badges' }],
      },
    ],
  },
  {
    id: 'content',
    title: 'Content & metadata',
    description: 'How content is imported, described and shared.',
    showContents: true,
    groups: [
      {
        id: 'imports',
        title: 'Imports',
        scope: 'site',
        fields: [
          {
            kind: 'toggle',
            id: 'system.autoPublishImport',
            label: 'Publish manifests automatically after import',
            binding: system('autoPublishImport'),
          },
          positive('import.ocr', 'Process OCR automatically during IIIF manifest import', 'skipAutomaticOCRImport', {}),
        ],
      },
      {
        id: 'metadata-display',
        title: 'Metadata display',
        scope: 'site',
        description: 'Choose which metadata is shown, in what order, and combine fields.',
        links: [{ label: 'Edit metadata display', href: '/configure/site/metadata', menuLabel: 'Metadata display' }],
      },
      {
        id: 'metadata-suggestions',
        title: 'Metadata suggestions',
        scope: 'project-default',
        description: 'Let people suggest additions or corrections to metadata.',
        fields: [
          toggle(
            'suggestions.collection',
            'Allow suggestions on collection metadata',
            'metadataSuggestions.collection'
          ),
          toggle('suggestions.manifest', 'Allow suggestions on manifest metadata', 'metadataSuggestions.manifest'),
          toggle('suggestions.canvas', 'Allow suggestions on image metadata', 'metadataSuggestions.canvas'),
        ],
      },
      {
        id: 'vocabularies',
        title: 'External vocabularies',
        scope: 'site',
        description: 'Controlled vocabularies used for autocomplete when tagging.',
        links: [
          { label: 'Manage external vocabularies', href: '/configure/site/terms', menuLabel: 'External vocabularies' },
        ],
      },
      {
        id: 'annotation-styles',
        title: 'Annotation styles',
        scope: 'site',
        description: 'How annotations look.',
        links: [{ label: 'Edit annotation styles', href: '/site/annotation-styles', menuLabel: 'Annotation styles' }],
      },
      {
        id: 'activity-feeds',
        title: 'Activity feeds',
        scope: 'project-default',
        description: 'Feeds of changes for other systems. Only new activity is recorded after a feed is enabled.',
        fields: [
          toggle('feeds.manifest', 'Include completed manifests', 'activityStreams.manifest'),
          toggle('feeds.curated', 'Include the curated activity feed', 'activityStreams.curated'),
        ],
        links: [
          {
            label: 'Feed addresses',
            href: '/system/activity-streams',
            menuLabel: 'Activity feeds',
            description: 'URLs other systems can follow',
          },
        ],
      },
    ],
  },
  {
    id: 'search',
    title: 'Search & browse',
    description: 'How visitors find and move between resources.',
    showContents: true,
    groups: [
      {
        id: 'browsing',
        title: 'Browsing',
        scope: 'project-default',
        description: 'When browsing is off, people only see resources they are assigned or randomly given.',
        fields: [
          toggle('browse.collections', 'Allow collection navigation', 'navigation.allowCollectionNavigation'),
          toggle('browse.manifests', 'Allow manifest navigation', 'navigation.allowManifestNavigation'),
          toggle('browse.canvases', 'Allow image navigation', 'navigation.allowCanvasNavigation'),
        ],
      },
      {
        id: 'search-results',
        title: 'Search results',
        scope: 'project-default',
        fields: [
          toggle('search.collections', 'Search collections', 'typesenseOptions.collections'),
          toggle('search.manifests', 'Search manifests', 'typesenseOptions.manifests'),
          toggle('search.canvases', 'Search images', 'typesenseOptions.canvases'),
          toggle('search.projects', 'Search projects', 'typesenseOptions.projects'),
          toggle('search.all', 'Offer an all resources tab', 'typesenseOptions.allResources'),
          toggle('search.infiniteScroll', 'Load more results as people scroll', 'searchOptions.infiniteScroll'),
          toggle('search.nonLatin', 'Support full-text search in non-Latin scripts', 'searchOptions.nonLatinFulltext'),
          toggle('search.multiField', 'Search across multiple fields', 'searchOptions.searchMultipleFields'),
        ],
      },
      {
        id: 'filters',
        title: 'Filters & facets',
        scope: 'project-default',
        fields: [
          toggle(
            'search.facetCount',
            'Show the number of matching manifests in each facet',
            'searchOptions.showSearchFacetCount'
          ),
          toggle('search.onlyManifests', 'Only show manifests (legacy)', 'searchOptions.onlyShowManifests', {
            advanced: true,
          }),
        ],
      },
      {
        id: 'indexing',
        title: 'Indexing',
        scope: 'site',
        fields: [
          {
            kind: 'toggle',
            id: 'system.searchIndexing',
            label: 'Update the search index automatically after contributions',
            binding: system('disableSearchIndexing'),
            invert: true,
          },
        ],
        links: [
          {
            label: 'Search indexing',
            href: '/enrichment/search-indexing',
            menuLabel: 'Search indexing',
            description: 'Choose search filters and combine metadata fields and values',
          },
          {
            label: 'Typesense playground',
            href: '/enrichment/typesense-playground',
            menuLabel: 'Typesense playground',
          },
        ],
      },
      {
        id: 'search-advanced',
        title: 'Advanced',
        advanced: true,
        scope: 'project-default',
        description: 'Technical query options.',
        fields: [
          {
            kind: 'select',
            id: 'search.strategy',
            label: 'Query strategy',
            help: 'The type of search used when building the query.',
            binding: project('searchStrategy'),
            options: [
              { value: 'websearch', label: 'Web search' },
              { value: 'phrase', label: 'Phrase' },
              { value: 'plain', label: 'Plain' },
              { value: 'raw', label: 'Raw' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'contributions',
    title: 'Contributions & review',
    description: 'How people contribute, how work is assigned, and how it is reviewed.',
    showContents: true,
    groups: [
      {
        id: 'contribution-rules',
        title: 'Contribution rules',
        scope: 'project-default',
        fields: [
          {
            kind: 'select',
            id: 'contrib.mode',
            label: 'Contribution mode',
            help: 'Changes many aspects of how contributions work.',
            binding: project('contributionMode'),
            defaultValue: 'annotation',
            options: [
              { value: 'annotation', label: 'Annotation mode' },
              { value: 'transcription', label: 'Transcription mode' },
            ],
          },
          {
            kind: 'number',
            id: 'contrib.max',
            label: 'Contributors per resource',
            help: 'Leave empty for no limit.',
            binding: project('maxContributionsPerResource'),
          },
          toggle('contrib.fork', 'Treat every submission as separate', 'forkMode', {
            help: 'Each submission is a distinct document rather than contributing to a single one.',
          }),
          positive(
            'contrib.repeat',
            'Allow repeat submissions from the same person on a resource',
            'preventMultipleUserSubmissionsPerResource'
          ),
        ],
      },
      {
        id: 'assignment',
        title: 'Assignment & expiry',
        scope: 'project-default',
        fields: [
          {
            kind: 'select',
            id: 'assign.granularity',
            label: 'When someone claims work, they receive',
            binding: project('claimGranularity'),
            defaultValue: 'canvas',
            options: [
              { value: 'canvas', label: 'A single image' },
              { value: 'manifest', label: 'The whole document' },
            ],
          },
          toggle('assign.sequential', 'Assign images in order', 'assigningCanvas.priorityRandomness'),
          toggle('assign.random', 'Assign images at random', 'assigningCanvas.randomlyAssignCanvas'),
          toggle('assign.randomCanvas', 'Pick a random image when picking a random resource', 'randomCanvas'),
          positive('assign.releaseCanvas', 'Allow contributors to release canvases', 'preventCanvasClaimRelease', {
            help: 'Contributors can release their own unsubmitted canvas claims so someone else can take them.',
            visibleWhen: values =>
              values['assign.granularity'] !== 'manifest' && values['contrib.mode'] !== 'transcription',
          }),
          {
            kind: 'number',
            id: 'assign.short',
            label: 'Expire unstarted tasks after (minutes)',
            help: 'Default is 10 minutes.',
            binding: project('shortExpiryTime'),
          },
          {
            kind: 'number',
            id: 'assign.long',
            label: 'Expire accepted tasks after (minutes)',
            help: 'Default is 1440 minutes (one day).',
            binding: project('longExpiryTime'),
          },
          {
            kind: 'number',
            id: 'assign.warning',
            label: 'Warn contributors after (milliseconds)',
            help: 'Leave blank to disable the warning.',
            binding: project('contributionWarningTime'),
          },
        ],
      },
      {
        id: 'editor',
        title: 'Editor',
        scope: 'project-default',
        fields: [
          {
            kind: 'select',
            id: 'editor.orientation',
            label: 'Editor layout',
            help: 'Contributors can still change this themselves.',
            binding: project('defaultEditorOrientation'),
            defaultValue: 'vertical',
            options: [
              { value: 'vertical', label: 'Form below the image' },
              { value: 'horizontal', label: 'Form beside the image' },
            ],
          },
          {
            kind: 'select',
            id: 'editor.polygon',
            label: 'Default drawing tool for regions',
            binding: project('defaultPolygonTool'),
            defaultValue: 'box',
            options: [
              { value: 'box', label: 'Box' },
              { value: 'pen', label: 'Polygon (pen)' },
            ],
          },
          positive(
            'editor.viewerControls',
            'Show viewer controls (zoom and home)',
            'modelPageOptions.hideViewerControls'
          ),
          toggle('editor.rotation', 'Allow rotating images', 'modelPageOptions.enableRotation'),
          toggle('editor.splitView', 'Allow split view', 'modelPageOptions.enableSplitView'),
          toggle('editor.resizing', 'Allow resizing editor panels', 'modelPageOptions.enableEditorResizing'),
          toggle(
            'editor.tooltips',
            'Show field descriptions as tooltips',
            'modelPageOptions.enableTooltipDescriptions'
          ),
          toggle('editor.fixedBar', 'Keep the transcription bar fixed', 'modelPageOptions.fixedTranscriptionBar'),
          toggle('editor.autosave', 'Save automatically while editing', 'modelPageOptions.enableAutoSave'),
          toggle('editor.notes', 'Allow personal notes', 'modelPageOptions.allowPersonalNotes', {
            help: 'Notes are only visible to the person who wrote them.',
          }),
          {
            kind: 'select',
            id: 'editor.contribAnnotations',
            label: 'Annotations on the contribution page',
            binding: project('modelPageShowAnnotations'),
            options: ANNOTATION_VISIBILITY,
            defaultValue: 'when-open',
          },
          {
            kind: 'select',
            id: 'editor.contribDocument',
            label: 'Document regions on the contribution page',
            binding: project('modelPageShowDocument'),
            options: ANNOTATION_VISIBILITY,
            defaultValue: 'when-open',
          },
          toggle('editor.cellFlagging', 'Allow flagging table cells', 'modelPageOptions.enableCellFlagging', {
            advanced: true,
            tabularOnly: true,
            help: 'Tabular projects only. Contributors can flag cells and add comments.',
          }),
          toggle(
            'editor.zoomTracking',
            'Keep the active table row aligned with the image',
            'modelPageOptions.enableZoomTracking',
            {
              advanced: true,
              tabularOnly: true,
              help: 'Tabular projects only.',
            }
          ),
          positive(
            'editor.zoomToggle',
            'Show the table row tracking toggle',
            'modelPageOptions.hideZoomTrackingToggle',
            { advanced: true, tabularOnly: true, visibleWhen: values => !!values['editor.zoomTracking'] }
          ),
          positive(
            'editor.zoomNudge',
            'Show the table row nudge controls',
            'modelPageOptions.hideZoomTrackingNudgeControls',
            { advanced: true, tabularOnly: true, visibleWhen: values => !!values['editor.zoomTracking'] }
          ),
          {
            kind: 'number',
            id: 'editor.tabularRows',
            label: 'Default number of table rows',
            help: 'Tabular projects only. Empty rows pre-filled for new drafts.',
            binding: project('tabularDefaultRowCount'),
            advanced: true,
            tabularOnly: true,
          },
          {
            kind: 'color',
            id: 'editor.tabularHeader',
            label: 'Table overlay colour: header row',
            binding: project('tabularHeaderOverlayColor'),
            advanced: true,
            tabularOnly: true,
          },
          {
            kind: 'color',
            id: 'editor.tabularRow',
            label: 'Table overlay colour: highlighted row',
            binding: project('tabularActiveRowOverlayColor'),
            advanced: true,
            tabularOnly: true,
          },
          {
            kind: 'color',
            id: 'editor.tabularCell',
            label: 'Table overlay colour: highlighted cell',
            binding: project('tabularActiveCellOverlayColor'),
            advanced: true,
            tabularOnly: true,
          },
        ],
      },
      {
        id: 'submission',
        title: 'Submission',
        scope: 'project-default',
        fields: [
          positive('submit.preview', 'Allow preview before submission', 'submissionOptions.disablePreview'),
          positive('submit.saveForLater', 'Show the Save for later button', 'modelPageOptions.disableSaveForLater'),
          toggle(
            'submit.saveBeside',
            'Show Save for later beside Submit',
            'submissionOptions.showSaveForLaterAlongsideSubmit',
            { visibleWhen: values => values['submit.saveForLater'] !== false }
          ),
          positive(
            'submit.nextPrompt',
            'Prompt for the next image after submission',
            'submissionOptions.disableNextCanvas'
          ),
          toggle(
            'submit.randomManifest',
            'Offer a random manifest after the last image is submitted',
            'showRandomManifestAfterSubmission'
          ),
          positive(
            'submit.editAfterSubmit',
            'Allow further changes after submission',
            'submissionOptions.preventContributionAfterSubmission'
          ),
          positive(
            'submit.editAfterReject',
            'Allow further changes after rejection',
            'submissionOptions.preventContributionAfterRejection'
          ),
          positive(
            'submit.afterExpiry',
            'Allow submissions after a task has expired',
            'submissionOptions.preventContributionAfterManifestUnassign'
          ),
        ],
      },
      {
        id: 'review',
        title: 'Review',
        scope: 'project-default',
        fields: [
          toggle('review.random', 'Assign a reviewer at random', 'randomlyAssignReviewer'),
          toggle('review.admins', 'Count administrators as reviewers', 'adminsAreReviewers'),
          {
            kind: 'reviewer-pool',
            id: 'review.pool',
            label: 'Reviewer pool',
            binding: project('reviewerPool'),
            legacyBinding: project('manuallyAssignedReviewer'),
            explicitOverride: true,
          },
          toggle('review.groupManifest', 'Keep reviews for the same document together', 'keepManifestReviewsTogether', {
            defaultValue: true,
            explicitOverride: true,
            help: 'Reuse an eligible reviewer for submissions from the same document when contributors claim whole documents.',
          }),
          {
            kind: 'number',
            id: 'review.approvals',
            label: 'Approvals required per submission',
            binding: project('revisionApprovalsRequired'),
          },
          toggle('review.merge', 'Allow merging submissions', 'reviewOptions.allowMerging'),
          toggle(
            'review.auto',
            'Allow automatic review when assigned to an automated user',
            'reviewOptions.enableAutoReview'
          ),
        ],
      },
      {
        id: 'training-video',
        title: 'Training video',
        scope: 'project-default',
        description: 'Offer a training video before contributors start work.',
        fields: [
          {
            kind: 'text',
            id: 'trainingVideo.helpPage',
            label: 'Training video help page',
            binding: project('trainingVideoPage'),
            explicitOverride: true,
            placeholder: '/help/my-project',
            help: "Path of the help page that holds this project's Training video block, for example /help/my-project. Leave empty for no training video.",
          },
          toggle(
            'trainingVideo.prompt',
            'Show the training video on the contribution page until the volunteer marks it as watched',
            'trainingVideoOptions.showOnContributionPage',
            { explicitOverride: true }
          ),
          positive(
            'trainingVideo.header',
            'Show the training video button in the site header',
            'trainingVideoOptions.hideHeaderButton',
            { explicitOverride: true }
          ),
        ],
      },
      {
        id: 'completion',
        title: 'Completion',
        scope: 'project-default',
        fields: [
          positive('complete.show', 'Keep completed resources visible on the project page', 'hideCompletedResources'),
          toggle(
            'complete.further',
            'Allow further submissions once an image is complete',
            'allowSubmissionsWhenCanvasComplete'
          ),
        ],
      },
    ],
  },
];

const contributionGroupIds = [
  'contribution-rules',
  'resource-submissions',
  'assignment',
  'editor',
  'timing',
  'submission',
  'annotation-visibility',
];

function contributionGroups(groups: SettingsGroup[]): SettingsGroup[] {
  const standard = contributionSettingsGroups(ProjectConfigContributions);
  const tabular = contributionSettingsGroups(ProjectConfigContributionsTabular);
  const hostedFields = new Map(
    groups.flatMap(group =>
      (group.fields || []).flatMap(field => ('binding' in field ? [[field.binding.path, field] as const] : []))
    )
  );

  return standard.map((group, index) => {
    const tabularFields = tabular[index].fields;
    const standardPaths = new Set(group.fields.map(field => field.path));
    const tabularPaths = new Set(tabularFields.map(field => field.path));
    const fields = [...group.fields, ...tabularFields.filter(field => !standardPaths.has(field.path))];
    return {
      id: contributionGroupIds[index],
      title: group.title,
      scope: 'project-default',
      fields: fields.map(field => {
        const existing = hostedFields.get(field.path);
        const visibility = {
          tabularOnly: !standardPaths.has(field.path),
          standardOnly: !tabularPaths.has(field.path),
        };
        if (!existing) return contributionControl(field, visibility);
        if (field.path === 'submissionOptions.showSaveForLaterAlongsideSubmit') {
          return {
            ...existing,
            ...visibility,
            visibleWhen: values => values['submit.saveForLater'] !== false && values['submit.preview'] !== false,
          };
        }
        return { ...existing, ...visibility };
      }),
    };
  });
}

function contributionControl(
  field: ContributionField,
  visibility: Pick<SettingsFieldBase, 'tabularOnly' | 'standardOnly'>
): SettingsField {
  const binding = project(field.path);
  const common = { id: field.path, label: field.label, help: field.description, binding, ...visibility };
  switch (field.kind) {
    case 'select':
      return {
        ...common,
        kind: 'select',
        options: field.options || [],
        defaultValue: typeof field.defaultValue === 'string' ? field.defaultValue : undefined,
      };
    case 'toggle':
      return { ...common, kind: 'toggle', invert: field.inverted };
    default:
      return { ...common, kind: field.numeric ? 'number' : field.kind };
  }
}

export const SETTINGS_PAGES = PANEL_DEFINITIONS.map(page => {
  if (page.id !== 'contributions') return page;
  return {
    ...page,
    groups: [
      ...contributionGroups(page.groups),
      ...page.groups.filter(group => ['review', 'completion', 'training-video'].includes(group.id)),
    ],
  };
});

export function fieldBindings(field: SettingsField): SettingsBinding[] {
  if (field.kind === 'reviewer-pool') return [field.binding, field.legacyBinding];
  if ('binding' in field) return [field.binding];
  if (field.kind === 'choice') {
    const seen = new Set<string>();
    return field.options
      .flatMap(option => option.set)
      .filter(item => !seen.has(item.path) && !!seen.add(item.path))
      .map(({ store, path }) => ({ store, path }));
  }
  if (field.kind === 'languages')
    return [
      { store: 'locale', path: 'displayLanguages' },
      { store: 'locale', path: 'contentLanguages' },
    ];
  return [];
}

/**
 * The pages and groups that make sense on an individual project: the project defaults only.
 * Site settings, and links to site-level screens, are left out.
 */
export function getProjectSettingsPages(): SettingsPageDefinition[] {
  return SETTINGS_PAGES.map(page => ({
    ...page,
    groups: page.groups
      .filter(group => group.scope === 'project-default')
      .map(group => ({
        ...group,
        links: undefined,
        fields: (group.fields || []).filter(field =>
          fieldBindings(field).every(binding => binding.store === 'project')
        ),
      }))
      .filter(group => group.fields.length > 0),
  })).filter(page => page.groups.length > 0);
}

export function getSettingsPage(id: string): SettingsPageDefinition | undefined {
  return SETTINGS_PAGES.find(page => page.id === id);
}

export function getValueAtPath(source: unknown, path: string): unknown {
  let current: unknown = source;
  for (const part of path.split('.')) {
    if (typeof current !== 'object' || current === null) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export function setValueAtPath<T extends object>(source: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split('.');
  const next: Record<string, unknown> = { ...(source as Record<string, unknown>) };
  if (rest.length === 0) {
    next[head] = value;
  } else {
    const child = next[head];
    next[head] = setValueAtPath(
      typeof child === 'object' && child !== null ? (child as object) : {},
      rest.join('.'),
      value
    );
  }
  return next as T;
}

export interface SettingsSources {
  details: Record<string, unknown>;
  system: Record<string, unknown>;
  project: Record<string, unknown>;
  locale: Record<string, unknown>;
}

export function readField(field: SettingsField, sources: SettingsSources): unknown {
  switch (field.kind) {
    case 'toggle': {
      const raw = getValueAtPath(sources[field.binding.store], field.binding.path);
      const stored = field.defaultValue === true ? raw !== false : !!raw;
      return field.invert ? !stored : stored;
    }
    case 'select': {
      const stored = getValueAtPath(sources[field.binding.store], field.binding.path);
      return typeof stored === 'string' && stored ? stored : field.defaultValue || '';
    }
    case 'choice': {
      const match = field.options.find(option =>
        option.set.every(item => !!getValueAtPath(sources[item.store], item.path) === !!item.value)
      );
      return match ? match.value : field.options[0].value;
    }
    case 'reviewer-pool':
      return {
        reviewerPool: getValueAtPath(sources[field.binding.store], field.binding.path),
        manuallyAssignedReviewer: getValueAtPath(sources[field.legacyBinding.store], field.legacyBinding.path),
      };
    case 'languages':
      return {
        display: (sources.locale.displayLanguages as string[]) || [],
        content: (sources.locale.contentLanguages as string[]) || [],
      };
    default: {
      const stored = getValueAtPath(sources[field.binding.store], field.binding.path);
      return stored === undefined || stored === null || stored === false ? '' : String(stored);
    }
  }
}

export interface SettingsWrite extends SettingsBinding {
  value: unknown;
}

/** Translate a displayed value back into the writes that store it. */
export function writeField(field: SettingsField, value: unknown): SettingsWrite[] {
  switch (field.kind) {
    case 'number': {
      const path = field.binding.path;
      if (value === '' || value === null || value === undefined) {
        const empty =
          path === 'maxContributionsPerResource' || path === 'contributionWarningTime'
            ? false
            : path === 'revisionApprovalsRequired'
              ? 1
              : undefined;
        return [{ ...field.binding, value: empty }];
      }
      const number = Number(value);
      if (!Number.isSafeInteger(number) || number < 0) throw new Error('Enter a non-negative whole number.');
      // The legacy expiry contract stores minutes as strings; count and user-id settings are numeric.
      return [
        { ...field.binding, value: ['shortExpiryTime', 'longExpiryTime'].includes(path) ? String(number) : number },
      ];
    }
    case 'toggle':
      return [{ ...field.binding, value: field.invert ? !value : !!value }];
    case 'choice': {
      const option = field.options.find(item => item.value === value);
      return option ? option.set.map(item => ({ ...item })) : [];
    }
    case 'reviewer-pool': {
      const { reviewerPool, manuallyAssignedReviewer } = value as ReviewerPoolConfig;
      return [
        { ...field.binding, value: reviewerPool },
        { ...field.legacyBinding, value: manuallyAssignedReviewer },
      ].filter(write => write.value !== undefined);
    }
    case 'languages': {
      const languages = value as { display: string[]; content: string[] };
      return [
        { store: 'locale', path: 'displayLanguages', value: languages.display },
        { store: 'locale', path: 'contentLanguages', value: languages.content },
      ];
    }
    default:
      return [{ ...field.binding, value }];
  }
}
