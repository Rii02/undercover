/** Pembuat CSV untuk ekspor rekap. Sel teks yang diawali = + - @ diberi tanda kutip tunggal di depan supaya tidak dibaca sebagai rumus Excel/Sheets. */
export type Cell = string | number | null | undefined;

export function csvCell(v: Cell): string {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function toCsv(rows: Cell[][]): string {
  return rows.map(r => r.map(csvCell).join(',')).join('\r\n');
}
