'use client';

import { useRef, useState } from 'react';
import {
  Bold,
  Code,
  Italic,
  Link as LinkIcon,
  List,
  type LucideIcon,
} from 'lucide-react';
import { QaAvatar } from './qa-avatar';

type Format = 'bold' | 'italic' | 'code' | 'link' | 'list';

const TOOLS: { format: Format; label: string; icon: LucideIcon }[] = [
  { format: 'bold', label: 'Bold', icon: Bold },
  { format: 'italic', label: 'Italic', icon: Italic },
  { format: 'code', label: 'Code', icon: Code },
  { format: 'link', label: 'Link', icon: LinkIcon },
  { format: 'list', label: 'Bulleted list', icon: List },
];

/**
 * Applies a format to the selected part of the text (start to end) and returns the new text and where
 * the selection should be afterwards. With nothing selected it adds a short example to type over.
 */
export function applyFormat(
  text: string,
  start: number,
  end: number,
  format: Format
) {
  const selected = text.slice(start, end);
  const before = text.slice(0, start);
  const after = text.slice(end);

  const wrap = (mark: string, example: string) => {
    const inner = selected || example;
    return {
      text: before + mark + inner + mark + after,
      start: start + mark.length,
      end: start + mark.length + inner.length,
    };
  };

  switch (format) {
    case 'bold':
      return wrap('**', 'bold text');
    case 'italic':
      return wrap('*', 'italic text');
    case 'code':
      return wrap('`', 'code');
    case 'link': {
      const label = selected || 'link text';
      const urlStart = start + label.length + 3;
      return {
        text: `${before}[${label}](https://)${after}`,
        start: urlStart,
        end: urlStart + 'https://'.length,
      };
    }
    case 'list': {
      // Every line the selection touches starts with "- ".
      const lineStart = text.lastIndexOf('\n', start - 1) + 1;
      const lines = text.slice(lineStart, end).split('\n');
      const bulleted = lines.map((line) => `- ${line}`).join('\n');
      return {
        text: text.slice(0, lineStart) + bulleted + after,
        start: lineStart + 2,
        end: lineStart + bulleted.length,
      };
    }
  }
}

/**
 * A text box with bold, italic, code, link and list buttons above it. The text is plain, with a little
 * formatting marks (`code`, **bold**), which QaContent draws when the text is shown.
 */
export function FormattingBox({
  value,
  onChange,
  label,
  placeholder,
  rows = 4,
}: {
  value: string;
  onChange: (value: string) => void;
  /** What screen readers call the box. */
  label: string;
  placeholder?: string;
  rows?: number;
}) {
  const box = useRef<HTMLTextAreaElement>(null);

  const format = (kind: Format) => {
    const el = box.current;
    if (!el) return;
    const result = applyFormat(value, el.selectionStart, el.selectionEnd, kind);
    onChange(result.text);
    // Keep the cursor on the new text once React has put it in the box.
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(result.start, result.end);
    });
  };

  return (
    <div className="rounded-lg border border-[#1c0e04] bg-[#fffdf9] focus-within:border-brand">
      <div
        className="flex gap-1 border-b border-[#efe2d0] px-2 py-1.5"
        role="toolbar"
        aria-label="Formatting"
      >
        {TOOLS.map(({ format: kind, label: toolLabel, icon: Icon }) => (
          <button
            key={kind}
            type="button"
            onClick={() => format(kind)}
            aria-label={toolLabel}
            title={toolLabel}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded text-[#3d2b1f] transition-colors hover:bg-[#fdeee4] hover:text-brand"
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </button>
        ))}
      </div>
      <textarea
        ref={box}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        rows={rows}
        className="type-body block min-h-[110px] w-full resize-y bg-transparent px-4 py-3 text-[#1c0e04] placeholder:text-[#7a6655] focus:outline-none"
      />
    </div>
  );
}

/**
 * Where a learner writes an answer: the formatting box and a button to send it. `onSubmit` should
 * reject if sending fails, so the text is kept.
 */
export function AnswerEditor({
  authorName,
  placeholder = 'Write your response',
  submitLabel = 'Add an answer',
  isSubmitting,
  error,
  leading,
  onSubmit,
}: {
  /** Whose initials show beside the box. */
  authorName: string;
  placeholder?: string;
  submitLabel?: string;
  isSubmitting: boolean;
  error?: string;
  /** Something to show to the left of the send button, such as "Pin to top". */
  leading?: React.ReactNode;
  onSubmit: (content: string) => Promise<unknown>;
}) {
  const [text, setText] = useState('');

  const send = async () => {
    const content = text.trim();
    if (!content || isSubmitting) return;
    try {
      await onSubmit(content);
      setText('');
    } catch {
      // The text stays in the box, and the page shows the error.
    }
  };

  return (
    <div className="flex items-start gap-3.5 sm:gap-4">
      <QaAvatar name={authorName} />
      <div className="min-w-0 flex-1">
        <FormattingBox
          value={text}
          onChange={setText}
          label={placeholder}
          placeholder={placeholder}
        />

        {error && (
          <p role="alert" className="type-small mt-2 text-red-700">
            {error}
          </p>
        )}

        <div className="mt-3 flex items-center justify-between gap-3">
          <div>{leading}</div>
          <button
            type="button"
            onClick={send}
            disabled={!text.trim() || isSubmitting}
            className="inline-flex h-11 cursor-pointer items-center rounded-lg bg-brand-gradient px-6 font-body text-[15px] font-bold text-white shadow-md shadow-brand/30 transition-opacity hover:opacity-90 disabled:cursor-default disabled:opacity-50"
          >
            {isSubmitting ? 'Sending…' : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
