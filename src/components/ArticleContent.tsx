import { useRef, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { Bold, Heading2, Italic, Link as LinkIcon, List, ListOrdered, Underline } from "lucide-react";

type ArticleBodyEditorProps = {
  value: string;
  onChange: (value: string) => void;
};

function renderInline(text: string): ReactNode[] {
  const tokenPattern = /(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\+\+[^+\n]+\+\+|\*[^*\n]+\*|_[^_\n]+_|\[[^\]]+\]\([^)]+\))/g;
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenPattern.exec(text)) !== null) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));
    const token = match[0];
    const key = `${match.index}-${token}`;
    if (token.startsWith("**") || token.startsWith("__")) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`")) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith("++")) {
      nodes.push(<u key={key}>{token.slice(2, -2)}</u>);
    } else if (token.startsWith("*") || token.startsWith("_")) {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else {
      const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (link) {
        let safe = false;
        try {
          const parsed = new URL(link[2], "https://initprompt.invalid");
          safe = ["http:", "https:", "mailto:"].includes(parsed.protocol);
        } catch {
          safe = false;
        }
        nodes.push(safe
          ? <a key={key} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>
          : link[1]);
      }
    }
    cursor = match.index + token.length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

function isBlockStart(line: string): boolean {
  return /^#{1,3}\s+\S/.test(line) ||
    /^\s*[-*+]\s+\S/.test(line) ||
    /^\s*\d+\.\s+\S/.test(line);
}

export function FormattedArticle({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    if (!lines[index]?.trim()) {
      index += 1;
      continue;
    }
    const heading = lines[index]?.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const content = renderInline(heading[2]!);
      const key = `heading-${index}`;
      const level = heading[1]!.length;
      blocks.push(level === 1
        ? <h3 key={key}>{content}</h3>
        : level === 2
          ? <h4 key={key}>{content}</h4>
          : <h5 key={key}>{content}</h5>);
      index += 1;
      continue;
    }

    const firstListItem = lines[index]?.match(/^\s*([-*+])\s+(.+)$/) ??
      lines[index]?.match(/^\s*(\d+)\.\s+(.+)$/);
    if (firstListItem) {
      const ordered = /^\s*\d+\.\s+/.test(lines[index]!);
      const items: ReactNode[] = [];
      while (index < lines.length) {
        const item = ordered
          ? lines[index]?.match(/^\s*\d+\.\s+(.+)$/)
          : lines[index]?.match(/^\s*[-*+]\s+(.+)$/);
        if (!item) break;
        items.push(<li key={`item-${index}`}>{renderInline(item[2] ?? item[1]!)}</li>);
        index += 1;
      }
      blocks.push(ordered
        ? <ol key={`list-${index}`}>{items}</ol>
        : <ul key={`list-${index}`}>{items}</ul>);
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length && lines[index]?.trim() && !isBlockStart(lines[index]!)) {
      paragraph.push(lines[index]!);
      index += 1;
    }
    if (paragraph.length === 0) {
      paragraph.push(lines[index]!);
      index += 1;
    }
    blocks.push(
      <p key={`paragraph-${index}`}>
        {paragraph.map((line, lineIndex) => (
          <span key={lineIndex}>{lineIndex > 0 && <br />}{renderInline(line)}</span>
        ))}
      </p>,
    );
  }

  return <div className="formatted-article modal-text">{blocks}</div>;
}

export function ArticleBodyEditor({
  value,
  onChange,
}: ArticleBodyEditorProps) {
  const textarea = useRef<HTMLTextAreaElement>(null);

  const wrapSelection = (before: string, after: string, placeholder: string) => {
    const input = textarea.current;
    const start = input?.selectionStart ?? value.length;
    const end = input?.selectionEnd ?? value.length;
    const selected = value.slice(start, end);
    const content = selected || placeholder;
    const nextValue = `${value.slice(0, start)}${before}${content}${after}${value.slice(end)}`;
    onChange(nextValue);
    requestAnimationFrame(() => {
      if (!input) return;
      input.focus();
      input.setSelectionRange(
        start + before.length,
        start + before.length + content.length,
      );
    });
  };

  const prefixLines = (prefix: string) => {
    const input = textarea.current;
    const start = input?.selectionStart ?? value.length;
    const end = input?.selectionEnd ?? value.length;
    const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
    const lineEndIndex = value.indexOf("\n", end);
    const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;
    const selectedLines = value.slice(lineStart, lineEnd);
    const updatedLines = selectedLines.split("\n").map((line) => `${prefix}${line}`).join("\n");
    const nextValue = `${value.slice(0, lineStart)}${updatedLines}${value.slice(lineEnd)}`;
    onChange(nextValue);
    requestAnimationFrame(() => {
      if (!input) return;
      input.focus();
      const cursor = lineStart + updatedLines.length;
      input.setSelectionRange(cursor, cursor);
    });
  };

  const addLink = () => {
    const input = textarea.current;
    const start = input?.selectionStart ?? value.length;
    const end = input?.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || "link text";
    const before = `[${selected}](`;
    const after = ")";
    onChange(`${value.slice(0, start)}${before}https://example.com${after}${value.slice(end)}`);
    requestAnimationFrame(() => {
      if (!input) return;
      input.focus();
      const urlStart = start + before.length;
      input.setSelectionRange(urlStart, urlStart + "https://example.com".length);
    });
  };

  const keepEditorFocused = (event: ReactMouseEvent<HTMLButtonElement>) => event.preventDefault();

  return (
    <div className="article-editor">
      <div className="article-toolbar" role="toolbar" aria-label="Article formatting">
        <button type="button" title="Bold" aria-label="Bold" onMouseDown={keepEditorFocused} onClick={() => wrapSelection("**", "**", "bold text")}><Bold size={15} /></button>
        <button type="button" title="Italic" aria-label="Italic" onMouseDown={keepEditorFocused} onClick={() => wrapSelection("*", "*", "italic text")}><Italic size={15} /></button>
        <button type="button" title="Underline" aria-label="Underline" onMouseDown={keepEditorFocused} onClick={() => wrapSelection("++", "++", "underlined text")}><Underline size={15} /></button>
        <button type="button" title="Heading" aria-label="Heading" onMouseDown={keepEditorFocused} onClick={() => prefixLines("## ")}><Heading2 size={15} /></button>
        <button type="button" title="Bulleted list" aria-label="Bulleted list" onMouseDown={keepEditorFocused} onClick={() => prefixLines("- ")}><List size={15} /></button>
        <button type="button" title="Numbered list" aria-label="Numbered list" onMouseDown={keepEditorFocused} onClick={() => prefixLines("1. ")}><ListOrdered size={15} /></button>
        <button type="button" title="Insert link" aria-label="Insert link" onMouseDown={keepEditorFocused} onClick={addLink}><LinkIcon size={15} /></button>
        <span>Formatting is shown in the published article.</span>
      </div>
      <textarea
        ref={textarea}
        required
        minLength={10}
        rows={8}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Write the article content here."
        aria-label="Article content"
      />
    </div>
  );
}
