import { DatabasePoolConnectionType, sql } from 'slonik';
import type {
  ExportResourceRequest,
  SupportedExportResource,
  SupportedExportResourceTypes,
} from '../extensions/project-export/types';

export const projectExportSiteLock = 613141;

export interface ProjectExportRun {
  id: string;
  site_id: number;
  project_id: number;
  user_id: number;
  task_id: string | null;
  started_at: string | null;
  finished_at: string | null;
  staging_released_at: string | null;
  retry_of: string | null;
  request: ExportResourceRequest;
  inventory_ready: boolean;
}

export interface ExportWork {
  id: number;
  subject_type: SupportedExportResourceTypes;
  subject_id: number;
  parent_id: number;
  item_index: number;
  format_index: number;
  override?: {
    format: string;
    config: Record<string, unknown>;
    parentType: SupportedExportResourceTypes;
  } | null;
}

export interface DerivedExportWork {
  format: string;
  config: Record<string, unknown>;
  subject: SupportedExportResource;
  parentType: SupportedExportResourceTypes;
}

export interface ExportWorkError {
  subject: { type: SupportedExportResourceTypes; id: number };
  parent_id?: number;
  format: string;
  stage: 'render' | 'verify';
  code: string;
  attempts: number;
  message: string;
}

export interface StagedExportFile {
  path: string;
  disk_path: string;
}

type ExportDatabase = Pick<
  DatabasePoolConnectionType,
  'query' | 'transaction' | 'maybeOne' | 'one' | 'any' | 'oneFirst' | 'anyFirst'
>;

export class ProjectExportRepository {
  constructor(private readonly db: ExportDatabase) {}

  async register(
    id: string,
    site: number,
    project: number,
    user: number,
    request: ExportResourceRequest,
    retryOf?: string
  ) {
    await this.db.query(sql`
      insert into madoc_project_export_run (id, site_id, project_id, user_id, request, retry_of)
      values (${id}, ${site}, ${project}, ${user}, ${JSON.stringify(request)}::jsonb, ${retryOf ?? null})
    `);
  }

  async attach(id: string, task: string) {
    return this.db.maybeOne<ProjectExportRun>(sql`
      update madoc_project_export_run
      set task_id = ${task}
      where id = ${id} and (task_id is null or task_id = ${task})
      returning *
    `);
  }

  async get(id: string) {
    return this.db.maybeOne<ProjectExportRun>(sql`
      select * from madoc_project_export_run where id = ${id}
    `);
  }

  async getForTask(site: number, project: number, task: string) {
    return this.db.maybeOne<ProjectExportRun>(sql`
      select * from madoc_project_export_run
      where site_id = ${site} and project_id = ${project} and task_id = ${task}
    `);
  }

  async prepare(run: ProjectExportRun) {
    if (run.inventory_ready) return;
    const { id, request, project_id: project, site_id: site, retry_of: retryOf } = run;
    const plan = request.exportPlan!;
    const selected = request.standard?.manifestIds ?? [];
    const collection = request.standard?.collectionId ?? null;
    const prior = retryOf ? await this.get(retryOf) : undefined;
    if (prior?.staging_released_at) throw new Error('The recovery window for this export has expired');
    await this.db.transaction(async db => {
      if (prior?.inventory_ready) {
        await db.query(sql`
          insert into madoc_project_export_work
            (run_id, subject_type, subject_id, parent_id, item_index, format_index, generated_key, override, result)
          select ${id}, subject_type, subject_id, parent_id, item_index, format_index, generated_key, override,
            case when result in ('succeeded', 'empty') then result end
          from madoc_project_export_work where run_id = ${retryOf}
          order by id
        `);
        await db.query(sql`
          insert into madoc_project_export_file (run_id, work_id, path, disk_path)
          select ${id}, next_work.id, f.path, f.disk_path
          from madoc_project_export_file f
          join madoc_project_export_work prior on prior.id = f.work_id
          join madoc_project_export_work next_work on next_work.run_id = ${id}
            and next_work.subject_type = prior.subject_type
            and next_work.subject_id = prior.subject_id
            and next_work.parent_id = prior.parent_id
            and next_work.format_index = prior.format_index
            and next_work.generated_key = prior.generated_key
          where f.run_id = ${retryOf} and next_work.result = 'succeeded'
        `);
      } else {
        await db.query(sql`
          with recursive project_tree(id) as (
            select collection_id from iiif_project where id = ${project} and site_id = ${site}
            union
            select i.item_id from project_tree t
            join iiif_resource parent on parent.id = t.id and parent.type = 'collection'
            join iiif_derived_resource_items i on i.resource_id = t.id and i.site_id = ${site}
          ), selected_tree(id) as (
            select id from project_tree p
            where p.id = coalesce(${collection}::integer,
              (select collection_id from iiif_project where id = ${project} and site_id = ${site}))
            union
            select i.item_id from selected_tree t
            join iiif_resource parent on parent.id = t.id and parent.type = 'collection'
            join iiif_derived_resource_items i on i.resource_id = t.id and i.site_id = ${site}
          ), manifest as (
            select r.id from selected_tree t join iiif_resource r on r.id = t.id
            where r.type = 'manifest'
              and (${selected.length} = 0 or r.id = any(${sql.array(selected, 'int4')}))
          ), canvas as (
            select i.item_id as id, i.resource_id as parent_id,
              (row_number() over (partition by i.resource_id order by coalesce(i.item_index, 0), i.item_id) - 1)::int as item_index
            from manifest m
            join iiif_derived_resource_items i on i.resource_id = m.id and i.site_id = ${site}
            join iiif_resource r on r.id = i.item_id and r.type = 'canvas'
          ), inventory as (
            select 'project' as subject_type, ${project} as subject_id, 0 as parent_id, 0 as item_index,
              generate_series(0, ${plan.project.length - 1}) as format_index, 0 as depth
            union all
            select 'manifest', id, ${project}, 0,
              generate_series(0, ${plan.manifest.length - 1}), 1 from manifest
            union all
            select 'canvas', id, parent_id, item_index,
              generate_series(0, ${plan.canvas.length - 1}), 2 from canvas
          )
          insert into madoc_project_export_work (run_id, subject_type, subject_id, parent_id, item_index, format_index)
          select ${id}, subject_type, subject_id, parent_id, item_index, format_index
          from inventory order by depth, parent_id, item_index, subject_id, format_index
        `);
        if (request.standard && (selected.length || collection !== null)) {
          const count = await db.oneFirst<number>(sql`
            select count(*)::integer from madoc_project_export_work
            where run_id = ${id} and subject_type = 'manifest' and format_index = 0
          `);
          if (!count || (selected.length && count !== selected.length)) {
            throw new Error('The export selection is empty or includes resources outside this project');
          }
        }
      }
      await db.query(sql`
        update madoc_project_export_run set inventory_ready = true, started_at = now() where id = ${id}
      `);
    });
  }

  async pending(id: string, limit: number) {
    return this.db.any<ExportWork>(sql`
      select id, subject_type, subject_id, parent_id, item_index, format_index, override
      from madoc_project_export_work where run_id = ${id} and result is null
      order by id limit ${limit}
    `);
  }

  async canvasOrder(id: string, manifest: number) {
    return this.db.anyFirst<number>(sql`
      select subject_id from madoc_project_export_work
      where run_id = ${id} and subject_type = 'canvas' and parent_id = ${manifest} and format_index = 0
      order by item_index, subject_id
    `);
  }

  async scopeInventory(id: string) {
    return this.db.one<{ manifest_count: number; canvas_count: number }>(sql`
      select
        count(distinct subject_id) filter (where subject_type = 'manifest')::integer as manifest_count,
        count(distinct subject_id) filter (where subject_type = 'canvas')::integer as canvas_count
      from madoc_project_export_work
      where run_id = ${id} and format_index = 0 and subject_type in ('manifest', 'canvas')
    `);
  }

  async success(
    run: string,
    work: number,
    files: StagedExportFile[],
    children?: DerivedExportWork[],
    parentId?: number
  ) {
    await this.db.transaction(async db => {
      for (const file of files) {
        await db.query(sql`
          insert into madoc_project_export_file (run_id, work_id, path, disk_path)
          values (${run}, ${work}, ${file.path}, ${file.disk_path})
        `);
      }
      for (const [index, child] of (children || []).entries()) {
        await db.query(sql`
          insert into madoc_project_export_work
            (run_id, subject_type, subject_id, parent_id, format_index, generated_key, override)
          values (${run}, ${child.subject.type}, ${child.subject.id}, ${parentId!}, -1,
            ${`${work}:${index}`}, ${JSON.stringify({ format: child.format, config: child.config, parentType: child.parentType })}::jsonb)
        `);
      }
      await db.query(sql`
        update madoc_project_export_work set result = ${files.length ? 'succeeded' : 'empty'}
        where run_id = ${run} and id = ${work}
      `);
    });
  }

  async fail(run: string, work: number, error: ExportWorkError) {
    await this.db.query(sql`
      update madoc_project_export_work set result = 'failed', error = ${sql.json({ ...error })}
      where run_id = ${run} and id = ${work}
    `);
  }

  async stats(id: string) {
    return this.db.one<{ expected: number; succeeded: number; empty: number; failed: number }>(sql`
      select count(*)::integer as expected,
        count(*) filter (where result = 'succeeded')::integer as succeeded,
        count(*) filter (where result = 'empty')::integer as empty,
        count(*) filter (where result = 'failed')::integer as failed
      from madoc_project_export_work where run_id = ${id}
    `);
  }

  async files(id: string, after: string, limit: number) {
    return this.db.any<StagedExportFile & ExportWork>(sql`
      select f.path, f.disk_path, w.id, w.subject_type, w.subject_id, w.parent_id, w.item_index, w.format_index, w.override
      from madoc_project_export_file f join madoc_project_export_work w on w.id = f.work_id
      where f.run_id = ${id} and f.path > ${after}
      order by f.path limit ${limit}
    `);
  }

  async filePath(id: string, path: string) {
    const file = await this.db.maybeOne<{ disk_path: string }>(sql`
      select disk_path from madoc_project_export_file where run_id = ${id} and path = ${path}
    `);
    return file?.disk_path;
  }

  async manifestSummaryFiles(id: string, after: number, limit: number) {
    return this.db.any<{ id: number; disk_path: string }>(sql`
      select w.subject_id as id, f.disk_path
      from madoc_project_export_work w join madoc_project_export_file f on f.work_id = w.id and f.run_id = w.run_id
      where w.run_id = ${id} and w.subject_type = 'manifest' and w.format_index = 0 and w.subject_id > ${after}
        and f.path = 'manifests/' || w.subject_id || '/api.json'
      order by w.subject_id limit ${limit}
    `);
  }

  async missing(run: string, work: number, error: ExportWorkError) {
    await this.db.transaction(async db => {
      await db.query(sql`delete from madoc_project_export_file where run_id = ${run} and work_id = ${work}`);
      await new ProjectExportRepository(db).fail(run, work, error);
    });
  }

  async errors(id: string, after: number, limit: number) {
    return this.db.any<{ id: number; error: ExportWorkError }>(sql`
      select id, error from madoc_project_export_work
      where run_id = ${id} and result = 'failed' and id > ${after}
      order by id limit ${limit}
    `);
  }

  async finish(id: string) {
    await this.db.query(sql`
      update madoc_project_export_run set finished_at = coalesce(finished_at, now()) where id = ${id}
    `);
  }
}
