import { ChevronDown, Download, FileDown, Printer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { downloadText, htmlToMarkdown, safeFilename } from '../lib/files';
import { useToast } from './Toast';

interface ExportMenuProps {
  title: string;
  getHtml: () => string;
}

export function ExportMenu({ title, getHtml }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const exportMarkdown = () => {
    setOpen(false);
    const markdown = `# ${title}\n\n${htmlToMarkdown(getHtml())}`;
    const filename = `${safeFilename(title)}.md`;
    downloadText(filename, markdown, 'text/markdown');
    toast.success(`Downloaded ${filename}`);
  };

  const exportPdf = () => {
    setOpen(false);
    // The browser uses document.title as the suggested PDF filename.
    const previous = document.title;
    document.title = safeFilename(title);
    const restore = () => {
      document.title = previous;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.setTimeout(() => window.print(), 50);
  };

  return (
    <div className="menu" ref={rootRef}>
      <button
        type="button"
        className="btn btn--secondary btn--sm"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Export document"
        onClick={() => setOpen((o) => !o)}
      >
        <Download size={16} />
        <span className="hide-sm">Export</span>
        <ChevronDown size={14} className={`menu__chevron${open ? ' is-open' : ''}`} />
      </button>
      {open && (
        <div className="menu__panel" role="menu">
          <button type="button" role="menuitem" className="menu__item" onClick={exportMarkdown}>
            <FileDown size={18} />
            <span>
              <strong>Markdown</strong>
              <small>Download as .md file</small>
            </span>
          </button>
          <button type="button" role="menuitem" className="menu__item" onClick={exportPdf}>
            <Printer size={18} />
            <span>
              <strong>PDF</strong>
              <small>Print or save as PDF</small>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
