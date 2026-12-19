/** A question or reply is plain text with a little formatting: code blocks, bullet lists, paragraphs. */
type Block =
  | { type: 'code'; code: string }
  | { type: 'list'; items: string[] }
  | { type: 'text'; text: string };

/** Splits the text into blocks. ``` fences make code blocks; lines starting "- " make a list. */
export function parseBlocks(content: string): Block[] {
  const blocks: Block[] = [];

  content.split(/```\n?/).forEach((part, index) => {
    // Every second piece, between a pair of ``` marks, is code.
    if (index % 2 === 1) {
      blocks.push({ type: 'code', code: part.replace(/\n$/, '') });
      return;
    }
    part
      .split(/\n{2,}/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean)
      .forEach((paragraph) => {
        const lines = paragraph.split('\n');
        if (lines.every((line) => line.startsWith('- '))) {
          blocks.push({ type: 'list', items: lines.map((l) => l.slice(2)) });
        } else {
          blocks.push({ type: 'text', text: paragraph });
        }
      });
  });

  return blocks;
}

/** `code`, **bold**, *italic* and [a link](https://…). Anything else is shown as typed. */
const INLINE =
  /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/;

function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(INLINE).map((piece, index) => {
        // With the brackets in INLINE, every second piece is a formatted one.
        if (index % 2 === 0) return piece;
        if (piece.startsWith('`')) {
          return (
            <code
              key={index}
              className="rounded bg-[#fdeee4] px-1.5 py-0.5 font-mono text-[0.9em] text-[#a8480f]"
            >
              {piece.slice(1, -1)}
            </code>
          );
        }
        if (piece.startsWith('**')) {
          return <strong key={index}>{piece.slice(2, -2)}</strong>;
        }
        if (piece.startsWith('[')) {
          const [, label, href] = piece.match(/^\[([^\]]+)\]\((.+)\)$/) ?? [];
          return (
            <a
              key={index}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand underline underline-offset-2 hover:text-brand-light"
            >
              {label}
            </a>
          );
        }
        return <em key={index}>{piece.slice(1, -1)}</em>;
      })}
    </>
  );
}

/**
 * The words of a question or reply, drawn with their formatting. It builds the page from React elements
 * and never from raw HTML, so whatever someone types cannot run as code on the page.
 */
export function QaContent({ content }: { content: string }) {
  return (
    <div className="type-body space-y-4 leading-7 text-[#3d2b1f]">
      {parseBlocks(content).map((block, index) => {
        if (block.type === 'code') {
          return (
            <pre
              key={index}
              className="whitespace-pre-wrap break-words rounded-xl bg-[#1c0e04] p-4 font-mono text-[0.9em] leading-6 text-[#f5e6d3]"
            >
              <code>{block.code}</code>
            </pre>
          );
        }
        if (block.type === 'list') {
          return (
            <ul key={index} className="list-disc space-y-1 pl-6">
              {block.items.map((item, i) => (
                <li key={i}>
                  <Inline text={item} />
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index} className="whitespace-pre-line">
            <Inline text={block.text} />
          </p>
        );
      })}
    </div>
  );
}
