import { inflateRawSync } from "node:zlib"
import { describe, expect, it } from "vitest"
import { buildXlsx, columnName, excelSerial, MAX_CELL_TEXT } from "@/lib/files/xlsx"
import { csvResponse } from "@/lib/api"
import { EXPORT_GROUPS, exportGroups, groupsForType, type ExportGroup } from "@/lib/reports/export-fields"
import { exportCell, exportFileName, isExportRequest, parseExportRequest } from "@/lib/reports/export"

/** The files in a ZIP, read through its central directory as Excel does. */
function unzip(zip: Buffer): Record<string, string> {
  const end = zip.length - 22
  expect(zip.readUInt32LE(end)).toBe(0x06054b50)
  const out: Record<string, string> = {}
  let at = zip.readUInt32LE(end + 16)
  for (let i = 0; i < zip.readUInt16LE(end + 10); i++) {
    expect(zip.readUInt32LE(at)).toBe(0x02014b50)
    const packed = zip.readUInt32LE(at + 20)
    const size = zip.readUInt32LE(at + 24)
    const nameLength = zip.readUInt16LE(at + 28)
    const local = zip.readUInt32LE(at + 42)
    const name = zip.toString("utf8", at + 46, at + 46 + nameLength)
    expect(zip.readUInt32LE(local)).toBe(0x04034b50)
    const data = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    const content = inflateRawSync(zip.subarray(data, data + packed))
    expect(content.length).toBe(size)
    out[name] = content.toString("utf8")
    at += 46 + nameLength
  }
  return out
}

describe("Excel files", () => {
  it("names columns past Z", () => {
    expect([0, 25, 26, 51, 52, 701, 702].map(columnName)).toEqual(["A", "Z", "AA", "AZ", "BA", "ZZ", "AAA"])
  })
  it("turns dates into Excel day numbers", () => {
    expect(excelSerial("2026-12-11")).toBe(46367)
    expect(excelSerial("2026-12-11 12:00:00")).toBe(46367.5)
    expect(excelSerial("tomorrow")).toBeNull()
  })
  it("writes text, numbers and dates", async () => {
    const files = unzip(
      await buildXlsx([
        {
          name: "Tickets",
          columns: [{ header: "Subject" }, { header: "Hours", kind: "number" }, { header: "Created", kind: "datetime" }],
          rows: [
            ['=HYPERLINK("x") & <b>\u0007', 1.5, "2026-12-11 12:00:00"],
            [null, null, null],
          ],
        },
        { name: "Export details", columns: [{ header: "Setting" }], rows: [] },
      ])
    )
    const sheet = files["xl/worksheets/sheet1.xml"]
    // text, not a formula; markup escaped; control characters (which Excel rejects) removed
    expect(sheet).toContain('<c r="A2" t="inlineStr"><is><t xml:space="preserve">=HYPERLINK(&quot;x&quot;) &amp; &lt;b&gt;</t></is></c>')
    expect(sheet).not.toContain("<f>")
    expect(sheet).toContain('<c r="B2"><v>1.5</v></c>')
    expect(sheet).toContain('<c r="C2" s="2"><v>46367.5</v></c>')
    expect(sheet).toContain('<row r="3"></row>')
    expect(sheet).toContain('<autoFilter ref="A1:C3"/>')
    expect(files["xl/workbook.xml"]).toContain('<sheet name="Export details" sheetId="2" r:id="rId2"/>')
  })
  it("cuts text that is too long for a cell and keeps escape-like text as it is", async () => {
    const files = unzip(await buildXlsx([{ name: "S", columns: [{ header: "H" }], rows: [["x".repeat(MAX_CELL_TEXT + 10)], ["_x0041_"]] }]))
    expect(files["xl/worksheets/sheet1.xml"]).toContain(`>${"x".repeat(MAX_CELL_TEXT)}<`)
    expect(files["xl/worksheets/sheet1.xml"]).toContain(">_x005F_x0041_<")
  })
})

describe("CSV cells", () => {
  it("guards text against formulas but leaves negative numbers alone", async () => {
    const text = await csvResponse("x.csv", ["a", "b"], [["-cmd", -3]]).text()
    expect(text).toContain("'-cmd,-3")
  })
})

describe("export fields", () => {
  const custom = [
    { key: "asset_tag", label: "Asset tag", field_type: "text", ticket_types: null },
    { key: "downtime", label: "Downtime", field_type: "number", ticket_types: ["incident" as const] },
  ]
  const keys = (groups: ExportGroup[]) => groups.flatMap((g) => g.fields.map((f) => f.key))
  const staff = exportGroups(custom, { staff: true })
  const parse = (qs: string, groups = staff) => parseExportRequest(new URLSearchParams(qs), groups)

  it("has unique keys and labels", () => {
    const fields = EXPORT_GROUPS.flatMap((g: ExportGroup) => g.fields)
    expect(new Set(fields.map((f) => f.key)).size).toBe(fields.length)
    expect(new Set(fields.map((f) => f.label)).size).toBe(fields.length)
  })
  it("offers custom fields, and the requester's email only to staff", () => {
    expect(keys(staff)).toContain("custom.asset_tag")
    expect(keys(staff)).toContain("requester_email")
    expect(keys(exportGroups(custom, { staff: false }))).not.toContain("requester_email")
  })
  it("offers only the fields of the chosen record type", () => {
    const changes = keys(groupsForType(staff, "change"))
    expect(changes).toContain("backout_plan")
    expect(changes).not.toContain("root_cause")
    expect(changes).not.toContain("custom.downtime")
    expect(keys(groupsForType(staff, ""))).toEqual(keys(staff))
  })
  it("keeps the old CSV for requests without any export choice", () => {
    expect(isExportRequest(new URLSearchParams("view=all&type=incident"))).toBe(false)
    for (const k of ["fields=number", "from=2026-01-01", "to=2026-01-01", "date=closed", "format=xlsx"]) expect(isExportRequest(new URLSearchParams(k))).toBe(true)
  })
  it("reads the dates, filters and fields", () => {
    const r = parse("from=2026-11-12&to=2026-12-11&date=resolved&view=all&priority=high&format=xlsx&fields=subject,number,custom.asset_tag")
    expect(r).toMatchObject({ from: "2026-11-12", to: "2026-12-11", basis: "resolved", format: "xlsx", filters: { view: "all", priority: "high" } })
    expect(r.fields.map((f) => f.key)).toEqual(["number", "subject", "custom.asset_tag"]) // the order of the dialog
    expect(parse("format=csv")).toMatchObject({ from: null, to: null, basis: "created" })
    expect(parse("format=csv").fields).toHaveLength(keys(staff).length)
  })
  it("refuses wrong values instead of exporting something else", () => {
    expect(() => parse("from=2026-02-30")).toThrow("From is not a valid date")
    expect(() => parse("from=2026-12-11&to=2026-11-12")).toThrow("after the To date")
    expect(() => parse("date=toString")).toThrow("which date")
    expect(() => parse("format=pdf")).toThrow("xlsx or csv")
    expect(() => parse("fields=")).toThrow("at least one field")
    expect(() => parse("fields=number,password_hash")).toThrow("Field not available: password_hash")
    expect(() => parse("fields=requester_email", exportGroups([], { staff: false }))).toThrow("Field not available")
  })
  it("writes values the way the app shows them", () => {
    expect(exportCell({ key: "type", label: "" }, "service_request")).toBe("Service Request")
    expect(exportCell({ key: "status", label: "" }, "in_progress")).toBe("In progress")
    expect(exportCell({ key: "custom.ok", label: "" }, false)).toBe("No")
    expect(exportCell({ key: "custom.sites", label: "" }, ["Pune", "Delhi"])).toBe("Pune; Delhi")
    expect(exportCell({ key: "resolution_hours", label: "" }, 0)).toBe(0)
    expect(exportCell({ key: "category", label: "" }, null)).toBeNull()
  })
  it("names the file after the period", () => {
    expect(exportFileName({ from: "2026-11-12", to: "2026-12-11" }, "2026-12-13")).toBe("tickets-2026-11-12-to-2026-12-11")
    expect(exportFileName({ from: null, to: null }, "2026-12-13")).toBe("tickets-2026-12-13")
  })
})
