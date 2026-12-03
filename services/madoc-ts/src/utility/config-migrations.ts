import { ProjectConfiguration, ProjectConfigurationNEW } from '../types/schemas/project-configuration';
import { resolveTypesenseTabOptions } from '../search/typesense/project-filter';

function version1to2(config: ProjectConfiguration): ProjectConfigurationNEW {
  const {
    _version, // ignored
    projectPageOptions,
    hideProjectCollectionNavigation,
    hideProjectManifestNavigation,
    hideStatistics,
    manifestPageOptions,
    hideManifestMetadataOnCanvas,
    skipManifestListingPage,
    allowCollectionNavigation,
    allowManifestNavigation,
    allowCanvasNavigation,
    searchOptions,
    typesenseOptions,
    showSearchFacetCount,
    randomlyAssignCanvas,
    priorityRandomness,
    modelPageOptions,
    allowPersonalNotes,
    miradorCanvasPage,
    universalViewerCanvasPage,
    hideCanvasThumbnailNavigation,
    ...unchangedConfig
  } = config;

  const showRandomManifestAfterSubmission = modelPageOptions?.showRandomManifestAfterSubmission;
  const { allowEarlyManifestSubmission, showSaveForLaterAlongsideSubmit, ...contributionPageOptions } =
    modelPageOptions || {};

  return {
    _version: 2,
    _source: config._source,
    ...unchangedConfig,
    projectPageOptions: Object.assign({}, projectPageOptions || {}, {
      hideStatistics: hideStatistics,
      hideProjectCollectionNavigation: hideProjectCollectionNavigation,
      hideProjectManifestNavigation: hideProjectManifestNavigation,
    }),
    manifestPageOptions: Object.assign({}, manifestPageOptions || {}, {
      hideManifestMetadataOnCanvas: hideManifestMetadataOnCanvas,
      skipManifestListingPage: skipManifestListingPage,
    }),
    canvasPageOptions: {
      miradorCanvasPage: miradorCanvasPage,
      universalViewerCanvasPage: universalViewerCanvasPage,
      hideCanvasThumbnailNavigation: hideCanvasThumbnailNavigation,
    },
    navigation: {
      allowCollectionNavigation: allowCollectionNavigation,
      allowManifestNavigation: allowManifestNavigation,
      allowCanvasNavigation: allowCanvasNavigation,
    },
    searchOptions: Object.assign({}, searchOptions || {}, {
      showSearchFacetCount: showSearchFacetCount,
    }),
    typesenseOptions: resolveTypesenseTabOptions(typesenseOptions, searchOptions?.onlyShowManifests),
    assigningCanvas: {
      randomlyAssignCanvas: randomlyAssignCanvas,
      priorityRandomness: priorityRandomness,
    },
    modelPageOptions: Object.assign({}, contributionPageOptions, {
      allowPersonalNotes: allowPersonalNotes,
    }),
    submissionOptions: {
      allowEarlyManifestSubmission,
      showSaveForLaterAlongsideSubmit,
      disablePreview: modelPageOptions?.disablePreview,
      disableNextCanvas: modelPageOptions?.disableNextCanvas,
      preventContributionAfterManifestUnassign: modelPageOptions?.preventContributionAfterManifestUnassign,
      preventContributionAfterRejection: modelPageOptions?.preventContributionAfterRejection,
      preventContributionAfterSubmission: modelPageOptions?.preventContributionAfterSubmission,
    },
    preventMultipleUserSubmissionsPerResource: modelPageOptions?.preventMultipleUserSubmissionsPerResource,
    showRandomManifestAfterSubmission,
  };
}

function version2to1(config: ProjectConfigurationNEW): ProjectConfiguration {
  const {
    _version, // ignored
    manifestPageOptions: { hideManifestMetadataOnCanvas, skipManifestListingPage, ...manifestPageOptions } = {},
    searchOptions: { showSearchFacetCount, ...searchOptions } = {},
    assigningCanvas: { randomlyAssignCanvas, priorityRandomness } = {},
    modelPageOptions: { allowPersonalNotes, ...modelPageOptions } = {},
    projectPageOptions: {
      hideStatistics,
      hideProjectCollectionNavigation,
      hideProjectManifestNavigation,
      ...projectPageOptions
    } = {},
    navigation: { allowCollectionNavigation, allowManifestNavigation, allowCanvasNavigation } = {},
    preventMultipleUserSubmissionsPerResource,
    showRandomManifestAfterSubmission,
    submissionOptions: {
      allowEarlyManifestSubmission,
      showSaveForLaterAlongsideSubmit,
      disablePreview,
      disableNextCanvas,
      preventContributionAfterManifestUnassign,
      preventContributionAfterRejection,
      preventContributionAfterSubmission,
    } = {},
    canvasPageOptions: { miradorCanvasPage, universalViewerCanvasPage, hideCanvasThumbnailNavigation } = {},
    ...unchangedConfig
  } = config;

  return {
    _version: 1,
    _source: config._source,
    ...unchangedConfig,
    allowCollectionNavigation: allowCollectionNavigation || false,
    allowManifestNavigation: allowManifestNavigation || false,
    allowCanvasNavigation: allowCanvasNavigation || false,
    randomlyAssignCanvas,
    priorityRandomness,
    allowPersonalNotes,
    skipManifestListingPage,
    hideStatistics,
    hideProjectCollectionNavigation,
    hideProjectManifestNavigation,
    hideManifestMetadataOnCanvas,
    showSearchFacetCount,
    searchOptions,
    modelPageOptions: {
      ...modelPageOptions,
      ...(allowEarlyManifestSubmission === undefined ? {} : { allowEarlyManifestSubmission }),
      ...(showSaveForLaterAlongsideSubmit === undefined ? {} : { showSaveForLaterAlongsideSubmit }),
      preventMultipleUserSubmissionsPerResource,
      showRandomManifestAfterSubmission:
        typeof showRandomManifestAfterSubmission !== 'undefined'
          ? showRandomManifestAfterSubmission
          : (modelPageOptions as any).showRandomManifestAfterSubmission,
      disablePreview,
      disableNextCanvas,
      preventContributionAfterSubmission,
      preventContributionAfterRejection,
      preventContributionAfterManifestUnassign,
    },
    projectPageOptions,
    manifestPageOptions,
    miradorCanvasPage,
    universalViewerCanvasPage,
    hideCanvasThumbnailNavigation,
  };
}

export const migrateConfig = {
  version1to2,
  version2to1,
};
