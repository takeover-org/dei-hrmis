import "server-only";
import { db } from "@/lib/db";

/** Choices for the staff form: departments, units and serving people (for "Reports to"). */
export async function staffFormOptions(exceptId?: string) {
  const [departments, units, people] = await Promise.all([
    db.department.findMany({ where: { archivedAt: null }, orderBy: { name: "asc" } }),
    db.unit.findMany({ where: { archivedAt: null }, include: { department: true }, orderBy: { name: "asc" } }),
    db.staff.findMany({ where: { status: "SERVING", ...(exceptId ? { NOT: { id: exceptId } } : {}) }, orderBy: [{ firstName: "asc" }], select: { id: true, firstName: true, lastName: true, jobTitle: true } }),
  ]);
  return {
    departments: departments.map((d) => ({ id: d.id, name: d.name })),
    units: units.map((u) => ({ id: u.id, name: `${u.name} (${u.department.name})`, departmentId: u.departmentId })),
    people: people.map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}, ${p.jobTitle}` })),
  };
}
