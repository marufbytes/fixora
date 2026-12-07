import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ReportsDashboard, {
  type ReportBuildingOption,
} from "@/components/dashboard/ReportsDashboard";
import { STAFF_ROLES, getTenantOwnerId, requireRole } from "@/lib/rbac";
import { getCurrentMonthString, getMonthlyReportMetrics } from "@/lib/reports";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  const user = await requireRole(STAFF_ROLES);
  const tenantOwnerId = getTenantOwnerId(user);
  if (!tenantOwnerId) {
    redirect("/dashboard");
  }

  const currentMonth = getCurrentMonthString();

  const [initialMetrics, buildingRows] = await Promise.all([
    getMonthlyReportMetrics({ month: currentMonth, ownerId: tenantOwnerId }),
    prisma.building.findMany({
      where: { ownerId: tenantOwnerId },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const buildings: ReportBuildingOption[] = buildingRows;

  return <ReportsDashboard initialMetrics={initialMetrics} buildings={buildings} />;
}
