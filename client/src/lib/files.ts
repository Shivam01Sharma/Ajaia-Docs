import TurndownService from 'turndown';

export const IMPORT_EXTENSIONS = ['.txt', '.md', '.docx'] as const;
export const IMPORT_ACCEPT = IMPORT_EXTENSIONS.join(',');
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

/** Client-side mirror of the server's upload rules; returns an error message or null. */
export function validateImportFile(file: File): string | null {
  const dot = file.name.lastIndexOf('.');
  const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : '';
  if (!(IMPORT_EXTENSIONS as readonly string[]).includes(ext)) {
    return `“${file.name}” isn't supported. Choose a .txt, .md or .docx file.`;
  }
  if (file.size > MAX_IMPORT_BYTES) {
    return `“${file.name}” is ${formatBytes(file.size)} — the maximum is 5 MB.`;
  }
  if (file.size === 0) return `“${file.name}” is empty.`;
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** A title made safe for use as a download filename. */
export function safeFilename(title: string): string {
  const cleaned = title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, 120) || 'document';
}

let turndown: TurndownService | null = null;

/** Converts editor HTML to GitHub-flavoured-ish Markdown. */
export function htmlToMarkdown(html: string): string {
  if (!turndown) {
    turndown = new TurndownService({
      headingStyle: 'atx',
      bulletListMarker: '-',
      codeBlockStyle: 'fenced',
      emDelimiter: '_',
      hr: '---',
    });
    turndown.addRule('strikethrough', {
      filter: ['s', 'del'],
      replacement: (content) => `~~${content}~~`,
    });
  }
  return turndown.turndown(html).trim() + '\n';
}

export function downloadText(filename: string, text: string, mime = 'text/plain'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
