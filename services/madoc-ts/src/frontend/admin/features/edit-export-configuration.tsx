import React from 'react';
import { ExportConfig } from '../../../extensions/project-export/types';
import { EditShorthandCaptureModel } from '../../shared/capture-models/EditorShorthandCaptureModel';
import { EditorSlots } from '../../shared/capture-models/new/components/EditorSlots';

interface EditExportConfigurationProps {
  config: ExportConfig;
  value?: ExportConfig['configuration'];
  onUpdate: (newValues: any) => void;
}
export function EditExportConfiguration(props: EditExportConfigurationProps) {
  const editorConfig = props.config.configuration;

  if (!editorConfig) {
    // No config.
    return null;
  }

  return (
    <EditShorthandCaptureModel
      slotConfig={{}}
      // Matches the previous behaviour: the saved value is only read for its `editor`/`defaultValues` overrides.
      data={props.value?.defaultValues || editorConfig.defaultValues || {}}
      template={props.value?.editor || editorConfig.editor}
      onSave={newData => props.onUpdate(newData)}
      saveLabel="Update"
      keepExtraFields
      immutableFields={['project_id']}
    >
      <EditorSlots.TopLevelEditor />
    </EditShorthandCaptureModel>
  );
}
