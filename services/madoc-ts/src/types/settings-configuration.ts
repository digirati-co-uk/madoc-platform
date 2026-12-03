import type { ProjectConfiguration } from './schemas/project-configuration';

export interface SettingsConfigurationSnapshot {
  configuration: ProjectConfiguration;
  inherited: ProjectConfiguration;
  overrides: Partial<ProjectConfiguration>;
  version: string;
}

export interface SettingsConfigurationUpdate {
  set: Partial<ProjectConfiguration>;
  unset: string[];
}
