// Controls use the v2 editor contract. The Configurator persists the v1 paths.
const persistedPaths: Record<string, string> = {
  'projectPageOptions.hideStatistics': 'hideStatistics',
  'projectPageOptions.hideProjectCollectionNavigation': 'hideProjectCollectionNavigation',
  'projectPageOptions.hideProjectManifestNavigation': 'hideProjectManifestNavigation',
  'manifestPageOptions.hideManifestMetadataOnCanvas': 'hideManifestMetadataOnCanvas',
  'manifestPageOptions.skipManifestListingPage': 'skipManifestListingPage',
  'searchOptions.showSearchFacetCount': 'showSearchFacetCount',
  'modelPageOptions.allowPersonalNotes': 'allowPersonalNotes',
  preventMultipleUserSubmissionsPerResource: 'modelPageOptions.preventMultipleUserSubmissionsPerResource',
  showRandomManifestAfterSubmission: 'modelPageOptions.showRandomManifestAfterSubmission',
};

export function persistedProjectSetting(path: string) {
  const [parent, field] = path.split('.');
  if (field && ['assigningCanvas', 'canvasPageOptions', 'navigation'].includes(parent)) return field;
  if (field && parent === 'submissionOptions') return `modelPageOptions.${field}`;
  return persistedPaths[path] || path;
}
