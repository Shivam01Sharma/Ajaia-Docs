import sanitizeHtml from 'sanitize-html';

/** Allowlist mirrors exactly what the Tiptap editor can produce. */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's',
    'h1', 'h2', 'h3', 'ul', 'ol', 'li',
    'blockquote', 'code', 'pre', 'hr', 'a',
  ],
  allowedAttributes: {
    a: ['href'],
    '*': ['style'],
  },
  allowedStyles: {
    '*': { 'text-align': [/^(left|right|center|justify)$/] },
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  disallowedTagsMode: 'discard',
};

/** Strips anything outside the editor's feature set (scripts, iframes, event handlers…). */
export function sanitize(html: string): string {
  return sanitizeHtml(html, OPTIONS);
}
