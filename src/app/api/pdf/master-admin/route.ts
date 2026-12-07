import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import { formatDateInputWIB, todayDateWIB } from "@/lib/utils/date";
import { getAdminUserList } from "@/modules/admin-user/queries";
import { renderLaporanAdminHtml } from "@/modules/admin-user/pdf/template-admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const tgl = formatDateInputWIB(todayDateWIB());
  return servePdfResponse({
    filename: buildFilterPdfFilename("Master-Admin", [], {
      dari: tgl,
      sampai: tgl,
    }),
    landscape: true,
    superAdminOnly: true,
    renderHtml: async () => {
      const admins = await getAdminUserList();
      return renderLaporanAdminHtml(admins);
    },
  });
}
