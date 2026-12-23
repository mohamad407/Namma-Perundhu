import type { Row } from 'write-excel-file/browser';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Builds the workbook as a Blob. Every value is plain text, so a cell that starts with
 * = + - or @ is never stored as a formula (spreadsheet formula injection).
 * The header row is bold and frozen, and the table has a filter.
 */
export async function buildXlsxBlob(rows: Record<string, string>[], sheetName: string): Promise<Blob> {
  // Loaded on demand: the writer is only needed when an admin exports.
  const writeXlsxFile = (await import('write-excel-file/browser')).default;

  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  const data: Row[] = [
    headers.map((h) => ({ value: h, fontWeight: 'bold' as const })),
    ...rows.map((r) => headers.map((h) => ({ value: r[h] ?? '' }))),
  ];

  return writeXlsxFile(data.length > 0 && headers.length > 0 ? data : [[{ value: '' }]], {
    sheet: sheetName.slice(0, 31),
    columns: headers.map((h) => ({ width: Math.max(14, h.length + 4) })),
    stickyRowsCount: 1,
    autoFilter:
      headers.length > 0
        ? { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } }
        : false,
  }).toBlob();
}

/** Browser download of one sheet. Loaded only from the lazy admin chunk. */
export async function downloadXlsx(rows: Record<string, string>[], sheetName: string, filename: string): Promise<void> {
  const blob = await buildXlsxBlob(rows, sheetName);
  const url = URL.createObjectURL(new Blob([await blob.arrayBuffer()], { type: XLSX_MIME }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
