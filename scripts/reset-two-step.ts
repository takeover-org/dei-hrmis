/* For the system administrator, when no HR officer can sign in to do it in the portal (for example the only HR officer
   lost their phone): switches two-step sign-in off for one account. They set it up again at their next sign-in.
   Usage (Docker): docker compose run --rm tools pnpm reset-two-step DEI/0094 */
import { connect } from "./connect";

const db = connect();

async function main() {
  const staffNo = (process.argv[2] ?? "").toUpperCase();
  if (!staffNo) throw new Error("Give the staff number, for example: pnpm reset-two-step DEI/0094");
  const s = await db.staff.findUnique({ where: { staffNo }, include: { user: true } });
  if (!s?.user) throw new Error(`No account for ${staffNo}.`);
  const userId = s.user.id;
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null } }),
    db.recoveryCode.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } }),
    db.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    db.auditLog.create({ data: { action: "auth.two-step-reset", entity: "User", entityId: userId, detail: { by: "scripts/reset-two-step.ts" } } }),
  ]);
  console.log(`Two-step sign-in reset for ${s.firstName} ${s.lastName}. They set it up again at their next sign-in.`);
}

main().then(() => db.$disconnect()).catch(async (err) => { console.error(err instanceof Error ? err.message : err); await db.$disconnect(); process.exit(1); });
