const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** Escape user-supplied text before putting it into an HTML string (emails, confirmation pages). */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, c => ENTITIES[c])
}
