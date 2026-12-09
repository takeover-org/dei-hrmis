import "server-only";
import { randomUUID } from "node:crypto";
import { writeStored } from "@/lib/storage/store";

// Staff files and CVs are kept under random names, on the server's disk or in private Vercel Blob storage
// (src/lib/storage/store.ts). They are only ever served through /files/[id] and the CV route, which check who is asking.
export { readStored } from "@/lib/storage/store";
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
  await writeStored(storageKey, buf, kind.mime);
  return { storageKey, mimeType: kind.mime, sizeBytes: buf.length };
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
