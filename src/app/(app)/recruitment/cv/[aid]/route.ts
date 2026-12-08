import { getCurrentUser, hasRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { readStored } from "@/lib/staff/files";

// An applicant's CV: the HR office and the Permanent Secretary only. Anyone else gets "not found".
export async function GET(_req: Request, ctx: { params: Promise<{ aid: string }> }) {
  const { aid } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first.", { status: 401 });
  if (!hasRole(user, "HR", "EXECUTIVE")) return new Response("Not found.", { status: 404 });
  const a = await db.applicant.findUnique({ where: { id: aid } });
  if (!a?.cvKey || !a.cvMime) return new Response("Not found.", { status: 404 });
  let body: Buffer;
  try {
    body = await readStored(a.cvKey);
  } catch {
    return new Response("The file is missing from storage. Tell the system administrator.", { status: 410 });
  }
  await audit(db, { actorUserId: user.userId, action: "applicant.cv-open", entity: "Applicant", entityId: a.id });
  const ext = a.cvMime === "application/pdf" ? "pdf" : a.cvMime === "image/png" ? "png" : "jpg";
  const safe = `${a.firstName} ${a.lastName} CV`.replace(/[^\w .-]+/g, "").slice(0, 80) || "cv";
  return new Response(new Uint8Array(body), {
    headers: { "Content-Type": a.cvMime, "Content-Disposition": `attachment; filename="${safe}.${ext}"`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" },
  });
}
