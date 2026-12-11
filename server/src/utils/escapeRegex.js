/** Escape user input before using it in a RegExp, so a search for "c++" cannot break or slow the query (ReDoS). */
export function escapeRegex(input) {
  return String(input).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
