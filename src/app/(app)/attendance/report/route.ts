import { getCurrentUser, hasRole } from "@/lib/auth/dal";
import { monthRows, toCsv } from "@/lib/attendance/service";
import { todayYmd } from "@/lib/dates";

// Monthly attendance report as a CSV file (opens in Excel). HR and the Permanent Secretary only.
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !hasRole(user, "HR", "EXECUTIVE")) return new Response("Not found.", { status: 404 });
  const month = new URL(req.url).searchParams.get("month") ?? todayYmd().slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return new Response("Choose a month like 2026-11.", { status: 400 });
  const csv = "﻿" + toCsv(await monthRows(month)); // the BOM makes Excel read the file as UTF-8
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="attendance-${month}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
