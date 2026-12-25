// Where the dashboard keeps its work: Vercel Blob when it is connected, a local folder otherwise.
import 'server-only';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { del, get, list, put } from '@vercel/blob';

type Store = {
  read(name: string, options?: { fresh?: boolean }): Promise<Uint8Array<ArrayBuffer> | null>;
  write(name: string, data: string | Uint8Array<ArrayBuffer>, type: string): Promise<void>;
  /** Names that start with this folder, oldest first. */
  list(folder: string): Promise<string[]>;
  remove(names: string[]): Promise<void>;
};

const blobStore: Store = {
  async read(name, { fresh = false } = {}) {
    const found = await get(name, { access: 'private', useCache: !fresh });
    if (!found || found.statusCode !== 200) return null;
    return new Uint8Array(await new Response(found.stream).arrayBuffer());
  },
  async write(name, data, type) {
    await put(name, typeof data === 'string' ? data : Buffer.from(data), {
      access: 'private',
      contentType: type,
      addRandomSuffix: false,
      allowOverwrite: true,
    });
  },
  async list(folder) {
    const { blobs } = await list({ prefix: `${folder}/`, limit: 1000 });
    return blobs.map((b) => b.pathname).sort();
  },
  async remove(names) {
    if (names.length) await del(names);
  },
};

const FOLDER = path.join(process.cwd(), '.data');
const missing = (error: unknown) => (error as NodeJS.ErrnoException).code === 'ENOENT';
const fileStore: Store = {
  async read(name) {
    try {
      return new Uint8Array(await readFile(path.join(FOLDER, name)));
    } catch (error) {
      if (missing(error)) return null;
      throw error;
    }
  },
  async write(name, data) {
    const file = path.join(FOLDER, name);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
  },
  async list(folder) {
    try {
      return (await readdir(path.join(FOLDER, folder))).map((f) => `${folder}/${f}`).sort();
    } catch (error) {
      if (missing(error)) return [];
      throw error;
    }
  },
  async remove(names) {
    await Promise.all(names.map((n) => rm(path.join(FOLDER, n), { force: true })));
  },
};

const hasBlob = !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
/** On Vercel nothing can be kept until a Blob store is connected. */
export const canSave = hasBlob || !process.env.VERCEL;
export const store = hasBlob ? blobStore : fileStore;

export async function readJson<T>(name: string, options?: { fresh?: boolean }): Promise<T | null> {
  const data = await store.read(name, options);
  return data ? (JSON.parse(new TextDecoder().decode(data)) as T) : null;
}
export const writeJson = (name: string, value: unknown) =>
  store.write(name, JSON.stringify(value), 'application/json');
