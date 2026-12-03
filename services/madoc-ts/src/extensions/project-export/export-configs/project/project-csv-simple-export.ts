import { parseModelTarget } from '../../../../utility/parse-model-target';
import { ExportFile } from '../../server-export';
import type { ExportConfig, ExportDataOptions, ExportFileDefinition, SupportedExportResource } from '../../types';
import type { ApiClient } from '../../../../gateway/api';
import { readExportTargets } from '../../utils/read-export-targets';
import {
  isTabularCellFlagged,
  parseTabularCellFlags,
  sortTabularCellFlags,
  TABULAR_CELL_FLAGS_PROPERTY,
  type TabularCellFlag,
} from '../../../../frontend/shared/utility/tabular-cell-flags';
import {
  compareFieldKeysByTabularOrder,
  getTabularFieldOrderMap,
  hasTabularCellFlagsProperty,
} from './tabular-export-order';

type FieldRevision = Awaited<ReturnType<ApiClient['getProjectFieldsRaw']>>[number];

interface CsvDocument {
  document: FieldRevision;
  fields: Map<string, FieldRevision[]>;
}

function formatTabularCellReview(flag: TabularCellFlag): string {
  const base = `row ${flag.rowIndex + 1}, column ${flag.columnKey}`;
  const comment = typeof flag.comment === 'string' ? flag.comment.trim() : '';
  return comment ? `${base}: ${comment}` : base;
}

function getTabularCellReviewColumns(value: unknown): {
  tabular_flag_count: number;
  tabular_note_count: number;
  tabular_flags: string;
  tabular_notes: string;
} {
  const allReviews = sortTabularCellFlags(parseTabularCellFlags(value));
  const flags = allReviews.filter(flag => isTabularCellFlagged(flag));
  const notes = allReviews.filter(flag => !isTabularCellFlagged(flag));

  return {
    tabular_flag_count: flags.length,
    tabular_note_count: notes.length,
    tabular_flags: flags.map(formatTabularCellReview).join(' | '),
    tabular_notes: notes.map(formatTabularCellReview).join(' | '),
  };
}

export const projectCsvSimpleExport: ExportConfig = {
  type: 'project-csv-simple-export',
  supportedTypes: ['project'],
  metadata: {
    label: { en: ['Simple CSV Export'] },
    description: {
      en: [
        'Exports one summary row per document using one effective value per field. Use Field occurrences CSV for repeats and regions.',
      ],
    },
  },
  configuration: {
    defaultValues: {
      entity: '',
    },
    editor: {
      entity: {},
    },
  },
  hookConfig(subject, options, config) {
    if (config && subject.type === 'project') {
      const editor = config.editor as any;
      return {
        ...config,
        editor: {
          ...((editor as any) || {}),
          entity: {
            type: 'autocomplete-field',
            label: 'Entity from model',
            description: 'List will be empty if your capture model does not have any nested entities.',
            dataSource: `madoc-api://projects/${subject.id}/model-autocomplete`,
            requestInitial: true,
            outputIdAsString: true,
            clearable: true,
          },
          reviews: {
            type: 'checkbox-field',
            label: 'Submission filter',
            inlineLabel: 'Include reviews',
            description: 'Include submissions being reviewed in the export.',
          } as any,
        },
      };
    }
  },
  async exportData(
    subject: SupportedExportResource,
    options: ExportDataOptions<any>
  ): Promise<ExportFileDefinition[] | undefined> {
    let fieldOrderMap = new Map<string, number>();
    let isTabularProject = false;
    try {
      const project = await options.api.getProject(subject.id);
      fieldOrderMap = getTabularFieldOrderMap(project?.template_config);
      isTabularProject = fieldOrderMap.size > 0 || hasTabularCellFlagsProperty(project?.template_config);
    } catch (err) {
      console.warn('CSV export: failed to load project template config for field ordering', {
        projectId: subject.id,
        err: String(err),
      });
    }

    const allPublished = await options.api.getProjectFieldsRaw(subject.id, {
      status: options.config.reviews ? 'all' : 'approved',
      entity: options.config.entity,
    });
    isTabularProject = isTabularProject || allPublished.some((item: any) => item.key === TABULAR_CELL_FLAGS_PROPERTY);

    const documents = new Map<string, CsvDocument>();
    const manifestIds: number[] = [];
    const canvasIds: number[] = [];

    for (const item of allPublished) {
      const key = `${item.model_id}/${item.doc_id}`;
      const document = documents.get(key) ?? { document: item, fields: new Map<string, FieldRevision[]>() };
      const revisions = document.fields.get(item.key) ?? [];
      revisions.push(item);
      document.fields.set(item.key, revisions);
      documents.set(key, document);

      const target = parseModelTarget(item.target);
      if (target.manifest && target.manifest.id !== undefined) {
        manifestIds.push(target.manifest.id);
      }
      if (target.canvas && target.canvas.id !== undefined) {
        canvasIds.push(target.canvas.id);
      }
    }

    const { manifests, canvases } = await readExportTargets(options.api, manifestIds, canvasIds);

    function findBest(fields: FieldRevision[]) {
      const revised = new Set(fields.map(r => r.revises));
      return fields.reduce((best, candidate) => (revised.has(candidate.id) ? best : candidate), fields[0]);
    }

    const mappedList = Array.from(documents.values(), ({ document, fields }) => {
      const row: Record<string, unknown> = { model_id: document.model_id, doc_id: document.doc_id };
      const orderedFields = [...fields].sort(([left], [right]) =>
        compareFieldKeysByTabularOrder(left, right, fieldOrderMap)
      );
      for (const [field, revisions] of orderedFields) {
        const value: unknown = findBest(revisions)?.value;
        if (field === TABULAR_CELL_FLAGS_PROPERTY) {
          Object.assign(row, getTabularCellReviewColumns(value));
        } else {
          Object.defineProperty(row, field, { value, enumerable: true, configurable: true, writable: true });
        }
      }

      const target = parseModelTarget(document.target);
      if (target.manifest?.id !== undefined) {
        const manifest = manifests.get(target.manifest.id);
        row.manifest = target.manifest.id;
        row.manifest_uri = manifest?.uri;
        row.manifest_label = manifest?.label;
      }
      if (target.canvas?.id !== undefined) {
        const canvas = canvases.get(target.canvas.id);
        row.canvas = target.canvas.id;
        row.canvas_uri = canvas?.uri;
        row.canvas_label = canvas?.label;
      }
      return row;
    });

    const columns = [
      ...new Set([
        'model_id',
        'doc_id',
        ...(isTabularProject ? fieldOrderMap.keys() : []),
        ...mappedList.flatMap(Object.keys),
      ]),
    ];
    const completeRows = mappedList.map(record =>
      Object.fromEntries(columns.map(column => [column, record[column] ?? '']))
    );
    return [await ExportFile.csv(completeRows, 'project-data/data.csv')];
  },
};
