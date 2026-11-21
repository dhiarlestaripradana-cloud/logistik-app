import { servePdfResponse } from "@/lib/pdf";
import { getDriverList } from "@/modules/driver/queries";
import { renderLaporanDriverHtml } from "@/modules/driver/pdf/template-driver";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return servePdfResponse({
    filename: "master-driver.pdf",
    renderHtml: async () => {
      const drivers = await getDriverList();
      return renderLaporanDriverHtml(drivers);
    },
  });
}
