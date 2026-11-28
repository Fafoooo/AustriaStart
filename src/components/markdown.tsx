import type { ReactNode } from "react";

// Minimal, safe markdown renderer for assistant answers (no raw HTML).
// Supports ### headings, bullet/numbered lists, `code`, **bold**, *italic*, [text](https://url), > quotes and [S1] citations.

function inline(text: string, citeHref: (id: string) => string | null, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`\n]+`|\*\*(?:[^*]|\*(?!\*))+\*\*|\*[^*]+\*|\[S\d+\]|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${keyBase}-${i++}`;
    if (tok.startsWith("`")) out.push(<code key={key} className="rounded bg-surface-2 px-1 py-0.5 text-[0.85em]">{tok.slice(1, -1)}</code>);
    // Bold may contain *italic* (e.g. "**Proof (*Studienerfolgsnachweis*):**"); render its inside inline too.
    else if (tok.startsWith("**")) out.push(<strong key={key}>{inline(tok.slice(2, -2), citeHref, key)}</strong>);
    else if (/^\[S\d+\]$/.test(tok)) {
      const id = tok.slice(1, -1);
      const href = citeHref(id);
      out.push(
        href ? (
          <a key={key} href={href} className="mx-0.5 rounded bg-legal-soft px-1 align-super text-[10px] font-bold text-legal no-underline">{id}</a>
        ) : (
          <sup key={key} className="text-[10px] font-bold text-legal">{id}</sup>
        ),
      );
    } else if (tok.startsWith("[")) {
      const mm = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(tok);
      out.push(mm ? <a key={key} href={mm[2]} target="_blank" rel="noopener noreferrer" className="font-semibold text-legal underline">{mm[1]}</a> : tok);
    } else out.push(<em key={key}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text, citeHref = () => null }: { text: string; citeHref?: (id: string) => string | null }) {
  const lines = text.split("\n");
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const items = list.items.map((it, i) => <li key={i}>{inline(it, citeHref, `li${blocks.length}-${i}`)}</li>);
    // Every block is keyed by its position in `blocks` (unique), never by source line index:
    // mixing the two made list and paragraph keys collide (React duplicate-key warning).
    const key = `b${blocks.length}`;
    blocks.push(list.ordered ? <ol key={key} className="list-decimal space-y-1 pl-5">{items}</ol> : <ul key={key} className="list-disc space-y-1 pl-5">{items}</ul>);
    list = null;
  };
  lines.forEach((raw, idx) => {
    const line = raw.trimEnd();
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const num = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || num) {
      const ordered = Boolean(num);
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? num)![1]);
      return;
    }
    flush();
    if (!line.trim()) return;
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      blocks.push(<h3 key={`b${blocks.length}`} className="mt-4 font-sans text-sm font-bold uppercase tracking-wide text-muted first:mt-0">{h[2].replace(/\*\*/g, "")}</h3>);
    } else if (line.startsWith(">")) {
      blocks.push(<p key={`b${blocks.length}`} className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">{inline(line.replace(/^>\s?/, ""), citeHref, `q${idx}`)}</p>);
    } else {
      blocks.push(<p key={`b${blocks.length}`}>{inline(line, citeHref, `p${idx}`)}</p>);
    }
  });
  flush();
  return <div className="space-y-2 text-[0.95rem] leading-relaxed">{blocks}</div>;
}
