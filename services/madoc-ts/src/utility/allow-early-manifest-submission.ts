import { ProjectConfiguration } from '../types/schemas/project-configuration';

export function allowsEarlyManifestSubmission(config: Partial<ProjectConfiguration>) {
  return (
    config.modelPageOptions?.allowEarlyManifestSubmission === true &&
    config.claimGranularity === 'manifest' &&
    config.contributionMode !== 'transcription' &&
    !config.shadow?.showCaptureModelOnManifest
  );
}
