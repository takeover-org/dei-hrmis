import { getCurrentUser, hasRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { readStored } from "@/lib/staff/files";

// Staff files are served only through here: HR and the Permanent Secretary may open any file;
// a staff member may open their own, except restricted ones (national ID, disciplinary).
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first.", { status: 401 });
  const doc = await db.staffDocument.findUnique({ where: { id } });
  const allowed = doc && !doc.archivedAt && (hasRole(user, "HR", "EXECUTIVE") || (doc.staffId === user.staffId && !doc.restricted));
  if (!doc || !allowed) return new Response("Not found.", { status: 404 });
  let body: Buffer;
  try {
    body = await readStored(doc.storageKey);
  } catch {
    return new Response("The file is missing from storage. Tell the system administrator.", { status: 410 });
  }
  if (doc.restricted) await audit(db, { actorUserId: user.userId, action: "file.open-restricted", entity: "StaffDocument", entityId: doc.id });
  const ext = doc.mimeType === "application/pdf" ? "pdf" : doc.mimeType === "image/png" ? "png" : "jpg";
  const safeName = doc.title.replace(/[^\w .-]+/g, "").slice(0, 80) || "document";
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `attachment; filename="${safeName}.${ext}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
