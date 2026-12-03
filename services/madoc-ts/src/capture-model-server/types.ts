interface BaseOptions {
  context?: string[];
}

export const CAPTURE_MODEL_LIST_PAGE_SIZE = 20;

export interface CaptureModelGetOptions extends BaseOptions {
  fullModel?: boolean;
  includeCanonical?: boolean;
  revisionStatus?: string;
  revisionStatuses?: string[];
  onlyRevisionFields?: boolean;
  showDeletedFields?: boolean;
  revisionId?: string;
  userId?: number;
  showAllRevisions?: boolean;
  filterDeletedRevisions?: boolean;
}
