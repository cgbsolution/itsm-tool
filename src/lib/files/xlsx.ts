/**
 * Writes Excel workbooks (.xlsx): a ZIP of XML files. Only what exports need: text, numbers and
 * dates, a bold header row that stays in view, filter buttons and column widths.
 *
 * Text is stored as text, never as a formula, so a ticket subject such as `=HYPERLINK(…)` is
 * harmless.
 */
import { once } from "node:events"
import { crc32, createDeflateRaw } from "node:zlib"

export type XlsxColumn = { header: string; kind?: "text" | "number" | "datetime" | "date" }

/**
 * Rows hold strings, numbers or null. A datetime is "YYYY-MM-DD HH:MM:SS" and a date is
 * "YYYY-MM-DD", both as they should read in the cell (Excel has no time zones).
 */
export type XlsxSheet = { name: string; columns: XlsxColumn[]; rows: (string | number | null)[][] }

/** Excel's limit for the text in one cell. */
export const MAX_CELL_TEXT = 32_767
const ROWS_PER_CHUNK = 500
const ROWS_MEASURED = 200
/** Indexes into cellXfs in STYLES. */
const STYLE = { text: 0, number: 0, header: 1, datetime: 2, date: 3 } as const

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
const PKG = "http://schemas.openxmlformats.org/package/2006"

const STYLES = `${XML}<styleSheet xmlns="${MAIN}"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd\\ mmm\\ yyyy\\ hh:mm"/><numFmt numFmtId="165" formatCode="dd\\ mmm\\ yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

/** Escapes text for XML. Characters XML does not allow are dropped: one would make Excel refuse the file. */
function esc(s: string): string {
  return s
    .toWellFormed()
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

/** 0 -> "A", 25 -> "Z", 26 -> "AA" */
export function columnName(i: number): string {
  let s = ""
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}

/** Excel stores a date as the number of days since 1899-12-30. Null when the text is not a date. */
export function excelSerial(v: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(v)
  if (!m) return null
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)) / 86_400_000 + 25_569
}

function textCell(ref: string, v: string, style: number): string {
  // "_x0041_" is an escape code in this format, so text that looks like one is escaped itself
  const text = esc(v.replace(/\r\n?/g, "\n").slice(0, MAX_CELL_TEXT)).replace(/_(?=x[0-9A-Fa-f]{4}_)/g, "_x005F_")
  return `<c r="${ref}"${style ? ` s="${style}"` : ""} t="inlineStr"><is><t xml:space="preserve">${text}</t></is></c>`
}

function cell(ref: string, v: string | number | null, kind: NonNullable<XlsxColumn["kind"]>): string {
  if (v === null || v === "") return ""
  if (typeof v === "number") return Number.isFinite(v) ? `<c r="${ref}"><v>${v}</v></c>` : ""
  if (kind === "datetime" || kind === "date") {
    const n = excelSerial(v)
    if (n !== null) return `<c r="${ref}" s="${STYLE[kind]}"><v>${n}</v></c>`
  }
  return textCell(ref, v, STYLE.text)
}

/** Width in characters: wide enough for the header (with its filter button) and the first rows. */
function columnWidth(col: XlsxColumn, i: number, rows: XlsxSheet["rows"]): number {
  let w = col.header.length + 4
  if (col.kind === "datetime") w = Math.max(w, 18)
  else if (col.kind === "date") w = Math.max(w, 12)
  else for (const r of rows.slice(0, ROWS_MEASURED)) w = Math.max(w, String(r[i] ?? "").split("\n", 1)[0].length + 2)
  return Math.min(w, 50)
}

function* sheetXml(sheet: XlsxSheet): Generator<string> {
  const { columns, rows } = sheet
  const names = columns.map((_, i) => columnName(i))
  yield `${XML}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>`
  yield columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${columnWidth(c, i, rows)}" customWidth="1"/>`).join("")
  yield `</cols><sheetData><row r="1">${columns.map((c, i) => textCell(`${names[i]}1`, c.header, STYLE.header)).join("")}</row>`
  for (let start = 0; start < rows.length; start += ROWS_PER_CHUNK) {
    let out = ""
    for (let r = start; r < Math.min(start + ROWS_PER_CHUNK, rows.length); r++) {
      out += `<row r="${r + 2}">`
      for (let c = 0; c < columns.length; c++) out += cell(`${names[c]}${r + 2}`, rows[r][c] ?? null, columns[c].kind ?? "text")
      out += "</row>"
    }
    yield out
  }
  yield `</sheetData><autoFilter ref="A1:${names[names.length - 1]}${rows.length + 1}"/></worksheet>`
}

/* ── ZIP ─────────────────────────────────────────────────────────────── */

type Entry = { name: Buffer; data: Buffer; crc: number; size: number }

/** Compresses piece by piece, so a large sheet is never held as one string. */
async function entry(name: string, parts: Iterable<string>): Promise<Entry> {
  const z = createDeflateRaw()
  const out: Buffer[] = []
  z.on("data", (b: Buffer) => out.push(b))
  const ended = once(z, "end")
  let crc = 0
  let size = 0
  for (const part of parts) {
    const b = Buffer.from(part, "utf8")
    crc = crc32(b, crc)
    size += b.length
    if (!z.write(b)) await once(z, "drain")
  }
  z.end()
  await ended
  return { name: Buffer.from(name, "utf8"), data: Buffer.concat(out), crc, size }
}

function zip(entries: Entry[]): Buffer {
  const body: Buffer[] = []
  const directory: Buffer[] = []
  let offset = 0
  for (const e of entries) {
    // the fields that the local and the central header share; 0x21 is the date 1980-01-01
    const shared = Buffer.alloc(26)
    shared.writeUInt16LE(20, 0)
    shared.writeUInt16LE(0x0800, 2)
    shared.writeUInt16LE(8, 4)
    shared.writeUInt16LE(0x21, 8)
    shared.writeUInt32LE(e.crc, 10)
    shared.writeUInt32LE(e.data.length, 14)
    shared.writeUInt32LE(e.size, 18)
    shared.writeUInt16LE(e.name.length, 22)
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE(offset, 10)
    body.push(Buffer.from("PK\x03\x04", "latin1"), shared, e.name, e.data)
    directory.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), shared, tail, e.name)
    offset += 4 + shared.length + e.name.length + e.data.length
  }
  const dir = Buffer.concat(directory)
  const end = Buffer.alloc(22)
  end.write("PK\x05\x06", 0, "latin1")
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(dir.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...body, dir, end])
}

/** The workbook as a file. Sheet names: at most 31 characters, none of `[]:*?/\`, all different. */
export async function buildXlsx(sheets: XlsxSheet[]): Promise<Buffer> {
  const n = sheets.map((_, i) => i + 1)
  const entries = [
    await entry("[Content_Types].xml", [
      `${XML}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`,
      ...n.map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`),
      "</Types>",
    ]),
    await entry("_rels/.rels", [`${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`]),
    await entry("xl/workbook.xml", [
      `${XML}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>`,
      ...sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`),
      // Excel looks for this hidden name next to each filter
      "</sheets><definedNames>",
      ...sheets.map((s, i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(s.name.replace(/'/g, "''"))}'!$A$1:$${columnName(s.columns.length - 1)}$${s.rows.length + 1}</definedName>`),
      "</definedNames></workbook>",
    ]),
    await entry("xl/_rels/workbook.xml.rels", [
      `${XML}<Relationships xmlns="${PKG}/relationships">`,
      ...n.map((i) => `<Relationship Id="rId${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i}.xml"/>`),
      `<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    ]),
    await entry("xl/styles.xml", [STYLES]),
  ]
  for (const [i, s] of sheets.entries()) entries.push(await entry(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)))
  return zip(entries)
}
