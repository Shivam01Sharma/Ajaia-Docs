import { useEditorState, type Editor } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
  type LucideIcon,
} from 'lucide-react';

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
const ALT = MOD === '⌘' ? '⌥' : 'Alt';

type BlockType = 'p' | 'h1' | 'h2' | 'h3';

interface ToolButtonProps {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

function ToolButton({ icon: Icon, label, shortcut, active, disabled, onClick }: ToolButtonProps) {
  const tip = shortcut ? `${label} (${shortcut})` : label;
  return (
    <button
      type="button"
      className={`tool-btn${active ? ' is-active' : ''}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      data-tooltip={tip}
      // Keep the editor selection when clicking a toolbar button.
      onMouseDown={(e) => e.preventDefault()}
    >
      <Icon size={17} strokeWidth={2.1} />
    </button>
  );
}

const Divider = () => <span className="toolbar__divider" aria-hidden="true" />;

export function Toolbar({ editor, disabled = false }: { editor: Editor; disabled?: boolean }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      bulletList: e.isActive('bulletList'),
      orderedList: e.isActive('orderedList'),
      blockquote: e.isActive('blockquote'),
      align: e.isActive({ textAlign: 'center' }) ? 'center' : e.isActive({ textAlign: 'right' }) ? 'right' : 'left',
      block: (e.isActive('heading', { level: 1 })
        ? 'h1'
        : e.isActive('heading', { level: 2 })
          ? 'h2'
          : e.isActive('heading', { level: 3 })
            ? 'h3'
            : 'p') as BlockType,
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  const setBlock = (value: BlockType) => {
    if (value === 'p') chain().setParagraph().run();
    else chain().setHeading({ level: Number(value.slice(1)) as 1 | 2 | 3 }).run();
  };

  return (
    <div className={`toolbar${disabled ? ' is-disabled' : ''}`} role="toolbar" aria-label="Formatting">
      <div className="toolbar__group">
        <ToolButton icon={Undo2} label="Undo" shortcut={`${MOD}+Z`} disabled={disabled || !s.canUndo} onClick={() => chain().undo().run()} />
        <ToolButton icon={Redo2} label="Redo" shortcut={`${MOD}+Shift+Z`} disabled={disabled || !s.canRedo} onClick={() => chain().redo().run()} />
      </div>
      <Divider />
      <div className="toolbar__group">
        <label className="visually-hidden" htmlFor="block-type">
          Text style
        </label>
        <select
          id="block-type"
          className="toolbar__select"
          value={s.block}
          disabled={disabled}
          onChange={(e) => setBlock(e.target.value as BlockType)}
          data-tooltip={`Text style (${MOD}+${ALT}+0–3)`}
        >
          <option value="p">Normal text</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
        </select>
      </div>
      <Divider />
      <div className="toolbar__group">
        <ToolButton icon={Bold} label="Bold" shortcut={`${MOD}+B`} active={s.bold} disabled={disabled} onClick={() => chain().toggleBold().run()} />
        <ToolButton icon={Italic} label="Italic" shortcut={`${MOD}+I`} active={s.italic} disabled={disabled} onClick={() => chain().toggleItalic().run()} />
        <ToolButton icon={Underline} label="Underline" shortcut={`${MOD}+U`} active={s.underline} disabled={disabled} onClick={() => chain().toggleUnderline().run()} />
        <ToolButton icon={Strikethrough} label="Strikethrough" shortcut={`${MOD}+Shift+S`} active={s.strike} disabled={disabled} onClick={() => chain().toggleStrike().run()} />
      </div>
      <Divider />
      <div className="toolbar__group">
        <ToolButton icon={List} label="Bulleted list" shortcut={`${MOD}+Shift+8`} active={s.bulletList} disabled={disabled} onClick={() => chain().toggleBulletList().run()} />
        <ToolButton icon={ListOrdered} label="Numbered list" shortcut={`${MOD}+Shift+7`} active={s.orderedList} disabled={disabled} onClick={() => chain().toggleOrderedList().run()} />
        <ToolButton icon={Quote} label="Quote" shortcut={`${MOD}+Shift+B`} active={s.blockquote} disabled={disabled} onClick={() => chain().toggleBlockquote().run()} />
      </div>
      <Divider />
      <div className="toolbar__group">
        <ToolButton icon={AlignLeft} label="Align left" shortcut={`${MOD}+Shift+L`} active={s.align === 'left'} disabled={disabled} onClick={() => chain().setTextAlign('left').run()} />
        <ToolButton icon={AlignCenter} label="Align center" shortcut={`${MOD}+Shift+E`} active={s.align === 'center'} disabled={disabled} onClick={() => chain().setTextAlign('center').run()} />
        <ToolButton icon={AlignRight} label="Align right" shortcut={`${MOD}+Shift+R`} active={s.align === 'right'} disabled={disabled} onClick={() => chain().setTextAlign('right').run()} />
      </div>
      <Divider />
      <div className="toolbar__group">
        <ToolButton icon={Minus} label="Horizontal line" disabled={disabled} onClick={() => chain().setHorizontalRule().run()} />
        <ToolButton icon={RemoveFormatting} label="Clear formatting" disabled={disabled} onClick={() => chain().unsetAllMarks().clearNodes().run()} />
      </div>
    </div>
  );
}
