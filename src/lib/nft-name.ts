/** Collection names are matched across case and punctuation ("Mad Lads" = "mad-lads"). */
export function normalizeName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}
