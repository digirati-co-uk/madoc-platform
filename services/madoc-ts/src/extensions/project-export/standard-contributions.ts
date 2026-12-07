import { createWriteStream, promises as fs } from 'fs';
import { join } from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { stringify } from 'csv-stringify';
import { DatabasePoolConnectionType, sql } from 'slonik';
import type { Document } from '../../frontend/shared/capture-models/types/capture-model';
import type { BaseField } from '../../frontend/shared/capture-models/types/field-types';
import type { ExportWork, ProjectExportRun } from '../../repository/project-export-repository';
import { getCanvasImage, imageRegionColumns } from '../../utility/iiif-image-region';
import { exportDirectory, writeCandidate } from './export-artifact';
import {
  accumulateStandardContributions,
  type ContributionSummaryRow,
  contributionSummaryPath,
  standardContributionsPath,
} from './standard-summary';

interface ContributionModel {
  id: string;
  document_data: Document | null;
  manifest_id: number | null;
  canvas_id: number | null;
  manifest_source: string | null;
  canvas_source: string | null;
  canvas_width: number | null;
  canvas_height: number | null;
  canvas_items: unknown;
  canvas_index: number | null;
  approved: Array<{ id: string; status: string; revises?: string }>;
}

const columns = [
  'original_manifest_id',
  'original_canvas_id',
  'madoc_manifest_id',
  'madoc_canvas_id',
  'canvas_index',
  'madoc_contribution_id',
  'contribution_data',
  'capture_model_number',
  'status',
  'doc_id',
  'field_key',
  'revises',
  'revision_id',
  'revision_revises',
  'field_path',
  'selector_json',
  'selector_type',
  'region_x',
  'region_y',
  'region_width',
  'region_height',
  'image_service_url',
  'image_region_url',
  'canvas_width',
  'canvas_height',
];

function* documentRows(
  model: ContributionModel,
  approved: Map<string, ContributionModel['approved'][number]>,
  document: Document,
  image: ReturnType<typeof getCanvasImage>,
  parentPath: string[] = [],
  parentSelector?: BaseField['selector']
): Generator<ContributionSummaryRow & Record<string, unknown>> {
  if (!document.properties || typeof document.properties !== 'object') return;
  const documentSelector = document.selector?.state ? document.selector : parentSelector;
  for (const [key, children] of Object.entries(document.properties)) {
    if (!Array.isArray(children)) continue;
    const path = [...parentPath, key];
    for (const child of children) {
      if (!child || typeof child !== 'object') continue;
      if (child.type === 'entity' && 'properties' in child) {
        yield* documentRows(model, approved, child as Document, image, path, documentSelector);
        continue;
      }
      const field = child as BaseField;
      const revision = field.revision && approved.get(field.revision);
      if (!revision) continue;
      const selector = field.selector?.state ? field.selector : documentSelector;
      const box = selector?.type === 'box-selector' ? selector.state : undefined;
      const coordinates = box as { x?: number; y?: number; width?: number; height?: number } | undefined;
      yield {
        original_manifest_id: model.manifest_source,
        original_canvas_id: model.canvas_source,
        madoc_manifest_id: model.manifest_id,
        madoc_canvas_id: model.canvas_id,
        canvas_index: model.canvas_index,
        madoc_contribution_id: field.id,
        contribution_data: typeof field.value === 'string' ? field.value : JSON.stringify(field.value),
        capture_model_number: model.id,
        status: 'approved',
        doc_id: document.id,
        field_key: key,
        revises: field.revises,
        revision_id: revision.id,
        revision_revises: revision.revises,
        field_path: JSON.stringify(path),
        selector_json: selector ? JSON.stringify(selector.state) : undefined,
        selector_type: selector?.type,
        region_x: coordinates?.x,
        region_y: coordinates?.y,
        region_width: coordinates?.width,
        region_height: coordinates?.height,
        ...imageRegionColumns(image, selector),
        canvas_width: model.canvas_width,
        canvas_height: model.canvas_height,
      };
    }
  }
}

async function* contributionRows(db: DatabasePoolConnectionType, run: ProjectExportRun) {
  let cursor = '00000000-0000-0000-0000-000000000000';
  for (;;) {
    const models: readonly ContributionModel[] = await db.any<ContributionModel>(sql`
      with models as materialized (
        select m.id, m.document_id, m.target
        from capture_model m
        where m.site_id = ${run.site_id}
          and m.derived_from = (
            select capture_model_id from iiif_project where site_id = ${run.site_id} and id = ${run.project_id}
          )
          and m.id > ${cursor}::uuid
        order by m.id limit 48
      )
      select m.id, doc.document_data, membership.parent_id as manifest_id, membership.subject_id as canvas_id,
        membership.item_index as canvas_index, manifest.source as manifest_source, canvas.source as canvas_source,
        canvas.width as canvas_width, canvas.height as canvas_height, canvas.items_json as canvas_items,
        (
          select coalesce(json_agg(json_build_object('id', rev.id, 'status', rev.status, 'revises', rev.revises)), '[]')
          from capture_model_revision rev
          where rev.capture_model_id = m.id and rev.site_id = ${run.site_id} and rev.approved
        ) as approved
      from models m
      left join capture_model_document doc on doc.id = m.document_id and doc.site_id = ${run.site_id}
      left join lateral (
        select w.parent_id, w.subject_id, w.item_index
        from madoc_project_export_work w
        where w.run_id = ${run.id} and w.subject_type = 'canvas' and w.format_index = 0
          and w.subject_id = (
            select substring(model_target.value ->> 'id' from '^urn:madoc:canvas:([0-9]{1,10})$')::bigint
            from jsonb_array_elements(case when jsonb_typeof(m.target) = 'array' then m.target else '[]'::jsonb end) as model_target(value)
            where model_target.value ->> 'id' ~ '^urn:madoc:canvas:[0-9]{1,10}$'
            limit 1
          )
          and (
            not exists (
              select 1 from jsonb_array_elements(case when jsonb_typeof(m.target) = 'array' then m.target else '[]'::jsonb end) as model_target(value)
              where model_target.value ->> 'id' ~ '^urn:madoc:manifest:[0-9]+$'
            )
            or m.target @> jsonb_build_array(jsonb_build_object('id', 'urn:madoc:manifest:' || w.parent_id))
          )
        order by w.parent_id limit 1
      ) membership on true
      left join iiif_resource manifest on manifest.id = membership.parent_id
      left join iiif_resource canvas on canvas.id = membership.subject_id
      order by m.id
    `);
    if (!models.length) return;
    for (const model of models) {
      cursor = model.id;
      if (model.canvas_id === null || !model.document_data || !model.approved.length) continue;
      const image = getCanvasImage(
        model.canvas_source ?? undefined,
        model.canvas_width,
        model.canvas_height,
        model.canvas_items
      );
      yield* documentRows(
        model,
        new Map(model.approved.map(revision => [revision.id, revision])),
        model.document_data,
        image
      );
    }
  }
}

export async function writeStandardContributions(
  db: DatabasePoolConnectionType,
  run: ProjectExportRun,
  work: ExportWork
) {
  const diskPath = join(run.id, 'work', String(Math.floor(work.id / 1000)), `${work.id}-0`);
  const destination = join(exportDirectory, diskPath);
  const accumulator = accumulateStandardContributions();
  async function* summarizeRows() {
    for await (const row of contributionRows(db, run)) {
      accumulator.add(row);
      yield row;
    }
  }
  await writeCandidate(destination, candidate =>
    pipeline(Readable.from(summarizeRows()), stringify({ header: true, columns }), createWriteStream(candidate))
  );
  await writeCandidate(contributionSummaryPath(destination), candidate =>
    fs.writeFile(candidate, JSON.stringify(accumulator.summary()))
  );
  return { path: standardContributionsPath, disk_path: diskPath };
}
