import { createReadStream, promises as fs } from 'fs';
import { join } from 'path';
import { pipeline } from 'stream/promises';
import type { InternationalString } from '@iiif/presentation-3';
import Papa from 'papaparse';
import type { ProjectExportRepository } from '../../repository/project-export-repository';
import { exportDirectory } from './export-artifact';

export const standardSummaryPath = 'export-summary.json';
export const standardContributionsPath = 'project-data/contributions.csv';
export const contributionSummaryPath = (csv: string) => `${csv}-summary.json`;

export interface ContributionSummaryRow {
  madoc_manifest_id: number | string | null;
  madoc_canvas_id: number | string | null;
  capture_model_number: string;
  revision_id: string;
  field_key: string;
  contribution_data?: string;
}

interface ContributionSample {
  text: string;
  manifest_id: number;
  canvas_id: number;
}

interface ContributionSummary {
  values: number;
  submissions: number;
  canvases: number;
  fields: Array<{ key: string; count: number }>;
  samples: ContributionSample[];
  manifestCanvases: Record<string, number>;
}

interface StagedResource {
  label?: InternationalString;
  thumbnail?: unknown;
  canvas_order?: number[];
  madoc_url?: string;
  iiif_url?: string;
}

interface StagedProject {
  id: number;
  slug: string;
  label?: InternationalString;
  summary?: InternationalString;
  capture_model_id?: string;
  manifest_count?: number;
  canvas_count?: number;
}

export function accumulateStandardContributions() {
  let values = 0;
  let completedSubmissions = 0;
  let currentModel: string | undefined;
  const revisions = new Set<string>();
  const canvases = new Set<number>();
  const manifestCanvases = new Map<number, Set<number>>();
  const fields = new Map<string, number>();
  const samples: ContributionSample[] = [];

  return {
    add(row: ContributionSummaryRow) {
      const manifestId = Number(row.madoc_manifest_id);
      const canvasId = Number(row.madoc_canvas_id);
      if (!Number.isSafeInteger(manifestId) || manifestId <= 0 || !Number.isSafeInteger(canvasId) || canvasId <= 0)
        return;
      // Standard CSV rows are grouped by capture model, and each revision belongs to one model.
      if (currentModel !== row.capture_model_number) {
        completedSubmissions += revisions.size;
        revisions.clear();
        currentModel = row.capture_model_number;
      }
      if (row.revision_id) revisions.add(row.revision_id);
      values++;
      canvases.add(canvasId);
      let includedCanvases = manifestCanvases.get(manifestId);
      if (!includedCanvases) manifestCanvases.set(manifestId, (includedCanvases = new Set()));
      includedCanvases.add(canvasId);
      if (row.field_key) fields.set(row.field_key, (fields.get(row.field_key) ?? 0) + 1);

      if (samples.length < 3 && !samples.some(sample => sample.canvas_id === canvasId)) {
        const text = row.contribution_data?.trim();
        if (text && !/^[\[{]/.test(text)) {
          samples.push({
            text: text.length > 240 ? `${text.slice(0, 239).trimEnd()}…` : text,
            manifest_id: manifestId,
            canvas_id: canvasId,
          });
        }
      }
    },
    summary(): ContributionSummary {
      return {
        values,
        submissions: completedSubmissions + revisions.size,
        canvases: canvases.size,
        fields: [...fields]
          .sort(([a, aCount], [b, bCount]) => bCount - aCount || a.localeCompare(b))
          .slice(0, 6)
          .map(([key, count]) => ({ key, count })),
        samples,
        manifestCanvases: Object.fromEntries([...manifestCanvases].map(([id, included]) => [id, included.size])),
      };
    },
  };
}

async function readContributionSummary(diskPath: string): Promise<ContributionSummary> {
  const csv = join(exportDirectory, diskPath);
  try {
    return JSON.parse(await fs.readFile(contributionSummaryPath(csv), 'utf8')) as ContributionSummary;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  // Runs staged before the summary was introduced can still be repaired after deployment.
  const accumulator = accumulateStandardContributions();
  await pipeline(
    createReadStream(csv),
    Papa.parse(Papa.NODE_STREAM_INPUT, { delimiter: ',', header: true, skipEmptyLines: true }),
    async rows => {
      for await (const row of rows) accumulator.add(row as ContributionSummaryRow);
    }
  );
  return accumulator.summary();
}

function thumbnailUrl(thumbnail: unknown) {
  const first = Array.isArray(thumbnail) ? thumbnail[0] : thumbnail;
  const id = first && typeof first === 'object' && 'id' in first ? first.id : first;
  if (typeof id !== 'string') return null;
  try {
    const url = new URL(id);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? id : null;
  } catch {
    return null;
  }
}

export async function buildStandardSummary(
  repository: Pick<ProjectExportRepository, 'filePath' | 'manifestSummaryFiles'>,
  runId: string,
  project: Pick<StagedProject, 'id' | 'slug'>
) {
  async function readStaged<T>(path: string): Promise<T | undefined> {
    const diskPath = await repository.filePath(runId, path);
    if (diskPath) return JSON.parse(await fs.readFile(join(exportDirectory, diskPath), 'utf8')) as T;
  }

  const [metadata, csv] = await Promise.all([
    readStaged<StagedProject>('project-metadata.json'),
    repository.filePath(runId, standardContributionsPath),
  ]);
  const contributionSummary = csv ? await readContributionSummary(csv) : null;
  const manifests = [];
  let after = 0;
  for (;;) {
    const files = await repository.manifestSummaryFiles(runId, after, 48);
    if (!files.length) break;
    const batch = await Promise.all(
      files.map(async ({ id, disk_path }) => {
        const manifest = JSON.parse(await fs.readFile(join(exportDirectory, disk_path), 'utf8')) as StagedResource;
        return {
          id,
          label: manifest.label ?? null,
          thumbnail: thumbnailUrl(manifest.thumbnail),
          madoc_url: manifest.madoc_url,
          iiif_url: manifest.iiif_url,
          canvas_count: manifest.canvas_order?.length ?? null,
          contributed_canvases: contributionSummary ? (contributionSummary.manifestCanvases[id] ?? 0) : null,
        };
      })
    );
    manifests.push(...batch);
    after = files[files.length - 1]!.id;
  }

  let contributions = null;
  if (contributionSummary) {
    const { manifestCanvases: _manifestCanvases, samples, ...stats } = contributionSummary;
    contributions = {
      ...stats,
      samples: await Promise.all(
        samples.map(async sample => {
          const canvas = await readStaged<StagedResource>(
            `manifests/${sample.manifest_id}/api/${sample.canvas_id}.json`
          );
          return { ...sample, canvas_label: canvas?.label ?? null, thumbnail: thumbnailUrl(canvas?.thumbnail) };
        })
      ),
    };
  }
  return {
    project: {
      ...project,
      label: metadata?.label ?? null,
      summary: metadata?.summary ?? null,
      capture_model_id: metadata?.capture_model_id,
      manifest_count: metadata?.manifest_count,
      canvas_count: metadata?.canvas_count,
    },
    contributions,
    manifests,
  };
}
