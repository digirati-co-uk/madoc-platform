/** Input accepted by Project administration. The server supplies all artifact and task storage paths. */
export interface ProjectExportCreateRequest {
  label: string;
  summary?: string;
  preset?: 'standard-v1';
  includeContributions?: boolean;
  manifestIds?: number[];
  collectionId?: number;
  request?: {
    exportPlan: {
      project?: Array<[string, { [key: string]: unknown }]>;
      manifest?: Array<[string, { [key: string]: unknown }]>;
      canvas?: Array<[string, { [key: string]: unknown }]>;
    };
  };
}
