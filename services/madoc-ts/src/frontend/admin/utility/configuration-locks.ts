// Template locks are declared against the persisted (v1) configuration.
const movedSettings: Record<string, string> = {
  allowCanvasNavigation: 'navigation.allowCanvasNavigation',
  allowCollectionNavigation: 'navigation.allowCollectionNavigation',
  allowManifestNavigation: 'navigation.allowManifestNavigation',
  randomlyAssignCanvas: 'assigningCanvas.randomlyAssignCanvas',
  priorityRandomness: 'assigningCanvas.priorityRandomness',
  allowPersonalNotes: 'modelPageOptions.allowPersonalNotes',
  'modelPageOptions.preventMultipleUserSubmissionsPerResource': 'preventMultipleUserSubmissionsPerResource',
  'modelPageOptions.showRandomManifestAfterSubmission': 'showRandomManifestAfterSubmission',
};

export function contributionSettingsLocks(locks: readonly string[] = []) {
  return locks.flatMap(lock => {
    if (lock === 'modelPageOptions') {
      return [
        lock,
        'submissionOptions',
        'preventMultipleUserSubmissionsPerResource',
        'showRandomManifestAfterSubmission',
      ];
    }
    if (lock.startsWith('modelPageOptions.')) {
      const option = lock.slice('modelPageOptions.'.length);
      if (
        [
          'showSaveForLaterAlongsideSubmit',
          'disablePreview',
          'disableNextCanvas',
          'allowEarlyManifestSubmission',
          'preventContributionAfterSubmission',
          'preventContributionAfterRejection',
          'preventContributionAfterManifestUnassign',
        ].includes(option)
      )
        return [lock, `submissionOptions.${option}`];
    }
    return movedSettings[lock] ? [lock, movedSettings[lock]] : [lock];
  });
}

export function isSettingLocked(path: string, locks: readonly string[]) {
  return locks.some(lock => path === lock || path.startsWith(`${lock}.`));
}

export function isSettingsObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function omitLockedSettings(
  settings: Record<string, unknown>,
  locks: readonly string[],
  prefix = ''
): Record<string, unknown> {
  const entries: Array<[string, unknown]> = [];
  for (const [key, value] of Object.entries(settings)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (isSettingLocked(path, locks)) continue;
    if (locks.some(lock => lock.startsWith(`${path}.`))) {
      // A scalar or array must not replace a parent with protected children.
      if (isSettingsObject(value)) entries.push([key, omitLockedSettings(value, locks, path)]);
    } else {
      entries.push([key, value]);
    }
  }
  return Object.fromEntries(entries);
}
