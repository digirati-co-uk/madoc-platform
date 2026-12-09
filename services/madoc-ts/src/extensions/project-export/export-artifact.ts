import { createReadStream, createWriteStream, promises as fs } from 'fs';
import { dirname, join } from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { randomUUID } from 'crypto';
import NodeStreamZip from 'node-stream-zip';
import { EXPORT_PATH } from '../../paths';
import type { ExportFileDefinition } from './types';

export const exportDirectory = join(EXPORT_PATH, 'project-runs');

export function exportArchive(runId: string) {
  return join(exportDirectory, runId, 'export.zip');
}

export function exportErrorReport(runId: string) {
  return join(exportDirectory, runId, 'errors.jsonl');
}

export function safeExportPath(value: string) {
  const path = value.replace(/^\/+/u, '');
  if (
    !path ||
    path.includes('\\') ||
    path.split('/').some(part => part === '' || part === '.' || part === '..') ||
    /[\u0000-\u001f\u007f:]/u.test(path)
  ) {
    throw new Error('Invalid export entry path');
  }
  return path;
}

// Work files are staged at private generated paths. Their public ZIP paths are registered separately.
export async function stageExportFile(runId: string, workId: number, index: number, file: ExportFileDefinition) {
  const relative = join(runId, 'work', String(Math.floor(workId / 1000)), `${workId}-${index}`);
  const destination = join(exportDirectory, relative);
  await writeCandidate(destination, async candidate => {
    if (file.content.type === 'url') {
      const response = await fetch(file.content.value, { signal: AbortSignal.timeout(60_000) });
      if (!response.ok || !response.body) throw new Error('Could not read the export source');
      await pipeline(
        Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),
        createWriteStream(candidate)
      );
    } else {
      await fs.writeFile(candidate, file.content.value, {
        encoding: (file.encoding as BufferEncoding | undefined) ?? 'utf8',
      });
    }
  });
  return { path: safeExportPath(file.path), disk_path: relative };
}

export async function writeCandidate(destination: string, write: (candidate: string) => Promise<void>) {
  await fs.mkdir(dirname(destination), { recursive: true });
  const candidate = `${destination}.${randomUUID()}.tmp`;
  try {
    await write(candidate);
    await fs.rename(candidate, destination);
  } finally {
    await fs.rm(candidate, { force: true });
  }
}

export async function publishExportArchive(
  target: string,
  entries: AsyncIterable<{ path: string; disk_path: string }>,
  root: string,
  started: Date
) {
  const { default: ZipStream } = await import('zip-stream');
  await writeCandidate(target, async candidate => {
    const zip = new ZipStream({ zlib: { level: 3 }, forceZip64: true });
    const output = pipeline(zip, createWriteStream(candidate));
    // Avoid accumulating a reaction on the archive-wide promise for every entry.
    const outputFailure = new AbortController();
    void output.catch(error => outputFailure.abort(error));
    let count = 0;
    try {
      for await (const entry of entries) {
        outputFailure.signal.throwIfAborted();
        const name = `${root}/${safeExportPath(entry.path)}`;
        const source = createReadStream(entry.disk_path);
        let abortEntry: (() => void) | undefined;
        try {
          await new Promise<void>((resolve, reject) => {
            abortEntry = () => reject(outputFailure.signal.reason);
            outputFailure.signal.addEventListener('abort', abortEntry, { once: true });
            source.once('error', reject);
            zip.entry(source, { name, date: started }, err => {
              if (err) reject(err);
              else resolve();
            });
          });
        } finally {
          if (abortEntry) outputFailure.signal.removeEventListener('abort', abortEntry);
          source.destroy();
        }
        count++;
      }
      zip.finalize();
      await output;
      const staged = new NodeStreamZip.async({ file: candidate, storeEntries: false });
      try {
        if ((await staged.entriesCount) !== count) throw new Error('The ZIP entry inventory is incomplete');
      } finally {
        await staged.close();
      }
    } catch (error) {
      zip.destroy();
      await output.catch(() => undefined);
      throw error;
    }
  });
}
