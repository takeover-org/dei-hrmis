import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { get, put } from "@vercel/blob";

// Where uploaded files are kept. Two places, chosen by FILE_STORAGE:
// - "disk" (default): the server's own disk, under FILE_STORAGE_DIR. This is what DEI's server uses.
// - "blob": a private Vercel Blob store, for the online demo on Vercel, whose disk does not keep files.
//   Needs the store connected to the Vercel project (or BLOB_READ_WRITE_TOKEN when running the seed from a laptop).
// Either way files are private: they are only ever served through routes that check who is asking.
// No server-only import, so the seed can use it too (see src/lib/staff/files.ts for the app's entry point).

// Read at run time, never at build time: the build's file tracer must not follow these paths (it would copy the whole
// project, uploaded files included, into the server build). The turbopackIgnore comments tell it so.
const root = () => path.resolve(/* turbopackIgnore: true */ process.env.FILE_STORAGE_DIR || "storage");
const inRoot = (key: string) => path.join(/* turbopackIgnore: true */ root(), key);
const inBlob = () => process.env.FILE_STORAGE === "blob";
const blobPath = (key: string) => `files/${key}`;

export const KEY_PATTERN = /^[0-9a-f-]{36}\.(pdf|jpg|png)$/;

export async function writeStored(key: string, body: Buffer, mimeType: string): Promise<void> {
  if (!KEY_PATTERN.test(key)) throw new Error("bad key");
  if (inBlob()) {
    await put(blobPath(key), body, { access: "private", contentType: mimeType, addRandomSuffix: false, allowOverwrite: false });
    return;
  }
  await mkdir(/* turbopackIgnore: true */ root(), { recursive: true });
  await writeFile(/* turbopackIgnore: true */ inRoot(key), body, { flag: "wx" });
}

export async function readStored(key: string): Promise<Buffer> {
  if (!KEY_PATTERN.test(key)) throw new Error("bad key");
  if (inBlob()) {
    const r = await get(blobPath(key), { access: "private", useCache: false });
    if (!r || r.statusCode !== 200) throw new Error("file not found");
    return Buffer.from(await new Response(r.stream).arrayBuffer());
  }
  return readFile(/* turbopackIgnore: true */ inRoot(key));
}
