// Workbooks: nodes whose content is sheets of cells rather than a TipTap document (src/lib/workbook.ts has its shape).

export const isWorkbook = (value: unknown): value is { type: 'workbook'; sheets: unknown[] } =>
  !!value && typeof value === 'object' && (value as { type?: unknown }).type === 'workbook' && Array.isArray((value as { sheets?: unknown }).sheets);

/** The words in a workbook, for search: its sheets' names and what was typed in its cells (formulas left out). */
export function workbookText(book: { sheets: unknown[] }): string {
  const parts: string[] = [];
  for (const s of book.sheets) {
    const sheet = s as { name?: unknown; cells?: Record<string, { v?: unknown } | null> } | null;
    if (!sheet) continue;
    if (typeof sheet.name === 'string') parts.push(sheet.name);
    for (const cell of Object.values(sheet.cells && typeof sheet.cells === 'object' ? sheet.cells : {})) {
      const v = cell?.v;
      if (typeof v !== 'string' || !v || (v.length > 1 && v.startsWith('='))) continue;
      parts.push(v.startsWith("'") ? v.slice(1) : v);
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}
