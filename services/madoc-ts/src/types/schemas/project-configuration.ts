type TabularProjectConfigurationFields = {
  tabularDefaultRowCount?: number | string;
  tabularHeaderOverlayColor?: string;
  tabularActiveRowOverlayColor?: string;
  tabularActiveCellOverlayColor?: string;
};

type TabularModelPageOptions = {
  enableCellFlagging?: boolean;
  enableZoomTracking?: boolean;
  hideZoomTrackingToggle?: boolean;
  hideZoomTrackingNudgeControls?: boolean;
  hideNudgeControls?: boolean;
  disableZoomTrackingOverlay?: boolean;
};

export type TypesenseSearchOptions = {
  allResources?: boolean;
  projects?: boolean;
  collections?: boolean;
  manifests?: boolean;
  canvases?: boolean;
};

export interface TrainingVideoOptions {
  showOnContributionPage?: boolean;
  hideHeaderButton?: boolean;
}

export type ProjectConfiguration = TabularProjectConfigurationFields & {
  _version?: 1;
  _source?: {
    siteConfig: Array<{ property: string; original: any; override: any }>;
    staticConfig: Array<{ property: string; original: any; override: any }>;
  };
  allowCollectionNavigation: boolean;
  allowManifestNavigation: boolean;
  allowCanvasNavigation: boolean;
  claimGranularity: 'canvas' | 'manifest';
  preventCanvasClaimRelease?: boolean;
  maxContributionsPerResource: false | number;
  revisionApprovalsRequired: number;
  allowSubmissionsWhenCanvasComplete: boolean;
  randomlyAssignReviewer: boolean;
  manuallyAssignedReviewer?: number | null;
  reviewerPool?: number[];
  keepManifestReviewsTogether?: boolean;
  adminsAreReviewers: boolean;
  hideCompletedResources: boolean;
  contributionWarningTime: false | number;
  randomlyAssignCanvas?: boolean;
  priorityRandomness?: boolean;
  randomCanvas?: boolean;
  skipAutomaticOCRImport?: boolean;
  allowPersonalNotes?: boolean;
  defaultEditorOrientation: 'vertical' | 'horizontal';
  defaultPolygonTool?: 'pen' | 'box';
  skipManifestListingPage?: boolean; // @todo move to manifest page options
  hideStatistics?: boolean; // @todo move to project page options
  hideProjectCollectionNavigation?: boolean; // @todo move to project page options
  hideProjectManifestNavigation?: boolean; // @todo move to project page options
  searchStrategy?: 'websearch' | 'phrase' | 'plain' | 'raw' | 'string';
  hideManifestMetadataOnCanvas?: boolean;
  hideCanvasThumbnailNavigation?: boolean;
  showSearchFacetCount?: boolean; // @todo move to searchOptions
  miradorCanvasPage?: boolean;
  universalViewerCanvasPage?: boolean;
  contributionMode?: 'transcription' | 'annotation';
  atlasBackground?: string;
  forkMode?: boolean;
  showRandomManifestAfterSubmission?: boolean;
  // New search options - need to migrate others to this.
  searchOptions?: {
    nonLatinFulltext?: boolean;
    searchMultipleFields?: boolean;
    onlyShowManifests?: boolean;
    infiniteScroll?: boolean;
  };
  typesenseOptions?: TypesenseSearchOptions;
  shortExpiryTime?: string;
  longExpiryTime?: string;

  modelPageShowAnnotations?: 'always' | 'when-open' | 'highlighted';
  modelPageShowDocument?: 'always' | 'when-open' | 'highlighted';
  canvasPageShowAnnotations?: 'always' | 'when-open' | 'highlighted';
  canvasPageShowDocument?: 'always' | 'when-open' | 'highlighted';

  modelPageOptions?: TabularModelPageOptions & {
    fixedTranscriptionBar?: boolean;
    allowEarlyManifestSubmission?: boolean;
    preventContributionAfterRejection?: boolean;
    preventContributionAfterSubmission?: boolean;
    preventMultipleUserSubmissionsPerResource?: boolean;
    showRandomManifestAfterSubmission?: boolean;
    preventContributionAfterManifestUnassign?: boolean;
    hideViewerControls?: boolean;
    disableSaveForLater?: boolean;
    showSaveForLaterAlongsideSubmit?: boolean;
    disablePreview?: boolean;
    disableNextCanvas?: boolean;
    enableRotation?: boolean;
    enableAutoSave?: boolean;
    enableTooltipDescriptions?: boolean;
    enableSplitView?: boolean;
    enableEditorResizing?: boolean;
    textOnlyOcrCorrection?: boolean;
  };
  projectPageOptions?: {
    hideStartContributing?: boolean;
    hideSearchButton?: boolean;
    hideRandomManifest?: boolean;
    hideRandomCanvas?: boolean;
    hideOpenInTheseus?: boolean;
  };
  reviewOptions?: {
    allowMerging?: boolean;
    enableAutoReview?: boolean;
  };
  manifestPageOptions?: {
    hideStartContributing?: boolean;
    hideOpenInMirador?: boolean;
    hideOpenInTheseus?: boolean;
    hideSearchButton?: boolean;
    hideRandomCanvas?: boolean;
    generatePDF?: boolean;
    hideGeneratePDF?: boolean;
    hideFilterImages?: boolean;
    directModelPage?: boolean;
    showIIIFLogo?: boolean;
    coveredImages?: boolean;
    rectangularImages?: boolean;
    hideCanvasLabels?: boolean;
  };
  headerOptions?: {
    hideSiteTitle?: boolean;
    hideProjectsLink?: boolean;
    hideCollectionsLink?: boolean;
    hideDashboardLink?: boolean;
    hidePageNavLinks?: boolean;
    showReviews?: boolean;
    hideSearchBar?: boolean;
  };
  activityStreams?: {
    manifest?: boolean;
    canvas?: boolean;
    curated?: boolean;
    published?: boolean;
  };
  metadataSuggestions?: {
    manifest?: boolean;
    collection?: boolean;
    canvas?: boolean;
  };

  // Training video, shown from the project's help page.
  trainingVideoPage?: string;
  trainingVideoOptions?: TrainingVideoOptions;

  // Configuration that's not available from the editor.
  shadow?: {
    showCaptureModelOnManifest?: boolean;
  };
};

export type ProjectConfigurationNEW = TabularProjectConfigurationFields & {
  _version: 2;
  _source?: {
    siteConfig: Array<{ property: string; original: any; override: any }>;
    staticConfig: Array<{ property: string; original: any; override: any }>;
  };

  headerOptions?: {
    hideSiteTitle?: boolean;
    hideProjectsLink?: boolean;
    hideCollectionsLink?: boolean;
    hideDashboardLink?: boolean;
    hidePageNavLinks?: boolean;
    hideSearchBar?: boolean;
  };

  projectPageOptions?: {
    hideStatistics?: boolean; // Changed to sub-item
    hideProjectCollectionNavigation?: boolean; // Changed to sub-item
    hideProjectManifestNavigation?: boolean; // Changed to sub-item
    hideStartContributing?: boolean;
    hideSearchButton?: boolean;
    hideRandomManifest?: boolean;
    hideRandomCanvas?: boolean;
    hideOpenInTheseus?: boolean;
  };

  // collectionPageOptions?: {
  //   //@todo collection page config dosent exist yet
  //   hideSearchButton?: false;
  //   hideRandomManifest?: false;
  //   hideRandomCanvas?: false;
  // };
  manifestPageOptions?: {
    hideManifestMetadataOnCanvas?: boolean; // Changed to sub-item
    hideStartContributing?: boolean;
    hideOpenInMirador?: boolean;
    hideOpenInTheseus?: boolean;
    hideSearchButton?: boolean;
    hideRandomCanvas?: boolean;
    hideFilterImages?: boolean;
    directModelPage?: boolean;
    showIIIFLogo?: boolean;
    generatePDF?: boolean;
    hideGeneratePDF?: boolean;
    coveredImages?: boolean;
    rectangularImages?: boolean;
    hideCanvasLabels?: boolean;
    skipManifestListingPage?: boolean; // Changed to sub-item
  };

  atlasBackground?: string;
  canvasPageOptions?: {
    miradorCanvasPage?: boolean;
    universalViewerCanvasPage?: boolean;
    hideCanvasThumbnailNavigation?: boolean;
  };

  // new parent
  navigation?: {
    allowCollectionNavigation: boolean; // Changed to sub-item
    allowManifestNavigation: boolean; // Changed to sub-item
    allowCanvasNavigation: boolean; // Changed to sub-item
  };

  searchStrategy?: 'websearch' | 'phrase' | 'plain' | 'raw' | 'string';
  searchOptions?: {
    nonLatinFulltext?: boolean;
    searchMultipleFields?: boolean;
    onlyShowManifests?: boolean;
    showSearchFacetCount?: boolean; // changed to sub-item
    infiniteScroll?: boolean;
  };
  typesenseOptions?: TypesenseSearchOptions;

  contributionMode?: 'transcription' | 'annotation';
  maxContributionsPerResource: false | number;
  preventMultipleUserSubmissionsPerResource?: boolean; // changed removed from parent
  showRandomManifestAfterSubmission?: boolean; // new
  forkMode?: boolean;
  claimGranularity: 'canvas' | 'manifest';
  preventCanvasClaimRelease?: boolean;

  // new parent
  assigningCanvas?: {
    randomlyAssignCanvas?: boolean; // changed to sub-item
    priorityRandomness?: boolean; // changed to sub-item
  };
  randomCanvas?: boolean;
  defaultEditorOrientation: 'vertical' | 'horizontal';
  defaultPolygonTool?: 'pen' | 'box';
  modelPageOptions?: TabularModelPageOptions & {
    hideViewerControls?: boolean;
    enableRotation?: boolean;
    fixedTranscriptionBar?: boolean;
    disableSaveForLater?: boolean;
    allowPersonalNotes?: boolean; // changed to sub-item
    enableAutoSave?: boolean;
    enableTooltipDescriptions?: boolean;
    enableSplitView?: boolean;
    enableEditorResizing?: boolean;
    textOnlyOcrCorrection?: boolean;
  };
  contributionWarningTime: false | number;
  shortExpiryTime?: string;
  longExpiryTime?: string;

  //new parent
  submissionOptions?: {
    allowEarlyManifestSubmission?: boolean;
    showSaveForLaterAlongsideSubmit?: boolean;
    disablePreview?: boolean; //changed parent
    disableNextCanvas?: boolean; // changed parent
    preventContributionAfterManifestUnassign?: boolean; // changed parent
    preventContributionAfterRejection?: boolean; // changed parent
    preventContributionAfterSubmission?: boolean; // changed parent
  };

  modelPageShowAnnotations?: 'always' | 'when-open' | 'highlighted';
  modelPageShowDocument?: 'always' | 'when-open' | 'highlighted';
  canvasPageShowAnnotations?: 'always' | 'when-open' | 'highlighted';
  canvasPageShowDocument?: 'always' | 'when-open' | 'highlighted';

  randomlyAssignReviewer: boolean;
  adminsAreReviewers: boolean;
  manuallyAssignedReviewer?: number | null;
  reviewerPool?: number[];
  keepManifestReviewsTogether?: boolean;
  revisionApprovalsRequired: number;

  reviewOptions?: {
    allowMerging?: boolean;
    enableAutoReview?: boolean;
  };
  hideCompletedResources: boolean;
  allowSubmissionsWhenCanvasComplete: boolean;

  //other
  skipAutomaticOCRImport?: boolean;
  metadataSuggestions?: {
    manifest?: boolean;
    collection?: boolean;
    canvas?: boolean;
  };
  activityStreams?: {
    manifest?: boolean;
    canvas?: boolean;
    curated?: boolean;
    published?: boolean;
  };

  // Training video, shown from the project's help page.
  trainingVideoPage?: string;
  trainingVideoOptions?: TrainingVideoOptions;

  // Configuration that's not available from the editor.
  shadow?: {
    showCaptureModelOnManifest?: boolean;
  };
};
