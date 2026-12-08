import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// Staff files live on the server's disk, outside the web root, under random names.
// They are only ever served through /files/[id], which checks who is asking.
// Read at run time, never at build time: the build's file tracer must not follow these paths (it would copy the whole
// project, uploaded files included, into the server build). The turbopackIgnore comments tell it so.
const root = () => path.resolve(/* turbopackIgnore: true */ process.env.FILE_STORAGE_DIR || "storage");
const inRoot = (key: string) => path.join(/* turbopackIgnore: true */ root(), key);
export const MAX_BYTES = 10 * 1024 * 1024;

const KINDS: { mime: string; ext: string; magic: (b: Buffer) => boolean }[] = [
  { mime: "application/pdf", ext: "pdf", magic: (b) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
  { mime: "image/jpeg", ext: "jpg", magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/png", ext: "png", magic: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
];

/** Checks the file's real contents (not its name) and stores it. Returns the storage key and type. */
export async function storeFile(file: File): Promise<{ storageKey: string; mimeType: string; sizeBytes: number }> {
  if (file.size === 0) throw new Error("The file is empty.");
  if (file.size > MAX_BYTES) throw new Error("The file is larger than 10 MB.");
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = KINDS.find((k) => k.magic(buf));
  if (!kind) throw new Error("Only PDF, JPG and PNG files can be added.");
  const storageKey = `${randomUUID()}.${kind.ext}`;
  await mkdir(/* turbopackIgnore: true */ root(), { recursive: true });
  await writeFile(/* turbopackIgnore: true */ inRoot(storageKey), buf, { flag: "wx" });
  return { storageKey, mimeType: kind.mime, sizeBytes: buf.length };
}

export async function readStored(storageKey: string): Promise<Buffer> {
  if (!/^[0-9a-f-]{36}\.(pdf|jpg|png)$/.test(storageKey)) throw new Error("bad key");
  return readFile(/* turbopackIgnore: true */ inRoot(storageKey));
}

export const DOCUMENT_CATEGORIES = [
  "Appointment letter",
  "Confirmation letter",
  "Academic certificates",
  "Professional certificates",
  "National ID copy",
  "Next of kin form",
  "Promotion or transfer letter",
  "Disciplinary record",
  "Appraisal report",
  "Other",
] as const;

/** Every staff file should have these. Missing ones show as alerts for HR. */
export const REQUIRED_DOCUMENTS = ["Appointment letter", "Academic certificates", "National ID copy", "Next of kin form"] as const;

/** Only HR and the Permanent Secretary can open these. */
export const RESTRICTED_CATEGORIES = new Set(["National ID copy", "Disciplinary record"]);
