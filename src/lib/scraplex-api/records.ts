/* Extracts record rows from an upstream API response so display (ResultView) and
   record-based credit billing (runOperation) always count the exact same items. */

export type Row = Record<string, unknown>;
export const isRow = (v: unknown): v is Row => !!v && typeof v === "object" && !Array.isArray(v);

/** The list inside an API answer, or the answer itself as one row. */
export function rowsOf(result: unknown): Row[] {
  if (Array.isArray(result)) return result.filter(isRow);
  if (!isRow(result)) return [];
  for (const v of Object.values(result)) {
    if (Array.isArray(v) && v.length && v.every(isRow)) return v;
    if (isRow(v)) {
      const inner = Object.values(v).find(x => Array.isArray(x) && x.length && x.every(isRow));
      if (inner) return inner as Row[];
    }
  }
  return [result];
}

export function countRecords(result: unknown): number {
  return rowsOf(result).length;
}
