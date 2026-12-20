import { Placeholder } from '@tiptap/extension-placeholder';
import { TextAlign } from '@tiptap/extension-text-align';
import { Underline } from '@tiptap/extension-underline';
import { StarterKit } from '@tiptap/starter-kit';

/**
 * The editor schema, shared by the live editor and the read-only version preview so
 * a historical version renders with exactly the same nodes, marks and typography.
 */
export function createEditorExtensions({ placeholder = 'Start writing…' }: { placeholder?: string } = {}) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      underline: false, // provided by @tiptap/extension-underline below
      link: { openOnClick: false, autolink: true },
    }),
    Underline,
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Placeholder.configure({ placeholder }),
  ];
}
