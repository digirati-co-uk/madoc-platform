import { promises as fs } from 'fs';
import { join } from 'path';
import { DatabasePoolType, sql } from 'slonik';
import { exportDirectory } from '../extensions/project-export/export-artifact';
import { projectExportSiteLock } from '../repository/project-export-repository';

export async function cleanProjectExportStaging(pool: DatabasePoolType) {
  const expired = await pool.any<{ id: string; site_id: number }>(sql`
    select id, site_id from madoc_project_export_run
    where staging_released_at is null
      and coalesce(finished_at, started_at, created_at) < now() - interval '7 days'
    order by created_at, id limit 200
  `);
  for (const run of expired) {
    await pool.transaction(async db => {
      // Don't remove a file while a run for this site is rendering or publishing.
      const acquired = await db.oneFirst<boolean>(
        sql`select pg_try_advisory_xact_lock(${projectExportSiteLock}, ${run.site_id})`
      );
      if (!acquired) return;
      const required = await db.oneFirst<boolean>(sql`
        select exists (
          select 1 from madoc_project_export_run child
          where child.retry_of = ${run.id}
            and child.staging_released_at is null
            and not child.inventory_ready
        ) or exists (
          select 1 from madoc_project_export_file f
          join madoc_project_export_run active on active.id = f.run_id
          where active.site_id = ${run.site_id}
            and f.run_id <> ${run.id} and f.disk_path like ${`${run.id}/%`}
            and active.staging_released_at is null
            and coalesce(active.finished_at, active.started_at, active.created_at) >= now() - interval '7 days'
        )
      `);
      if (required) return;
      const directory = join(exportDirectory, run.id);
      await fs.rm(join(directory, 'work'), { recursive: true, force: true });
      const files = await fs.readdir(directory).catch((error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return [];
        throw error;
      });
      await Promise.all(
        files.filter(file => file.endsWith('.tmp')).map(file => fs.rm(join(directory, file), { force: true }))
      );
      await db.query(sql`update madoc_project_export_run set staging_released_at = now() where id = ${run.id}`);
      await db.query(sql`delete from madoc_project_export_work where run_id = ${run.id}`);
    });
  }
}
