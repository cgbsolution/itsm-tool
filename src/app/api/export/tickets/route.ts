/**
 * GET /api/export/tickets — tickets as CSV or Excel. Needs report.view; at most 50 000 rows.
 *
 * Takes the same filters as /tickets (type, view, assignee, group, priority, requester, sla, q,
 * sort). The export dialog of /reports adds `from`, `to`, `date` (created | updated | resolved |
 * closed), `fields` (comma-separated, default all) and `format` (csv | xlsx). Without any of
 * those, the fixed CSV columns of the ticket list are returned.
 */
import type { NextRequest } from "next/server"
import { apiActor, apiError, csvResponse, requirePerm, xlsxResponse } from "@/lib/api"
import { buildXlsx } from "@/lib/files/xlsx"
import {
  exportChoices,
  exportDetails,
  exportFileName,
  exportGroupsFor,
  exportTicketColumns,
  exportTickets,
  isExportRequest,
  parseExportRequest,
  ticketExportRow,
  ticketFiltersFrom,
  TICKET_EXPORT_HEADER,
} from "@/lib/reports/export"
import { localDay } from "@/lib/reports/helpers"

export async function GET(req: NextRequest) {
  try {
    const actor = await apiActor(req)
    requirePerm(actor, "report.view")
    const sp = req.nextUrl.searchParams
    if (!isExportRequest(sp)) {
      const rows = await exportTickets(actor, ticketFiltersFrom(sp))
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "")
      return csvResponse(`tickets-${stamp}.csv`, TICKET_EXPORT_HEADER, rows.map(ticketExportRow))
    }

    const choices = await exportChoices(actor)
    const request = parseExportRequest(sp, exportGroupsFor(actor, choices))
    const result = await exportTicketColumns(actor, request)
    const name = exportFileName(request, localDay(new Date(), actor.tenant.timezone))
    const header = request.fields.map((f) => f.label)
    const res =
      request.format === "csv"
        ? csvResponse(`${name}.csv`, header, result.rows)
        : xlsxResponse(
            `${name}.xlsx`,
            await buildXlsx([
              { name: "Tickets", columns: request.fields.map((f) => ({ header: f.label, kind: f.kind === "bool" ? "text" : f.kind })), rows: result.rows },
              { name: "Export details", columns: [{ header: "Setting" }, { header: "Value" }], rows: exportDetails(actor, request, result, choices) },
            ])
          )
    // for the dialog's message
    res.headers.set("X-Export-Rows", String(result.rows.length))
    if (result.truncated) res.headers.set("X-Export-Truncated", "1")
    return res
  } catch (e) {
    return apiError(e)
  }
}
