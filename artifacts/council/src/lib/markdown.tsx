// Lightweight inline markdown renderer — avoids ESM bundling issues with react-markdown v10

export function parseInline(text: string, key: string | number): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const rx = /(\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+?)`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[2] !== undefined)
      parts.push(<strong key={`${key}-b${m.index}`} className="font-semibold text-foreground">{m[2]}</strong>);
    else if (m[3] !== undefined)
      parts.push(<em key={`${key}-i${m.index}`} className="italic">{m[3]}</em>);
    else if (m[4] !== undefined)
      parts.push(<code key={`${key}-c${m.index}`} className="text-xs bg-muted px-1 py-0.5 rounded font-mono text-foreground/80">{m[4]}</code>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.length === 1 ? parts[0] : <>{parts}</>;
}

export function MarkdownContent({ content }: { content: string }) {
  const nodes: React.ReactNode[] = [];
  const lines = content.split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trimEnd();

    if (/^#{1}\s/.test(line)) {
      nodes.push(<h1 key={i} className="text-base font-bold text-foreground mt-3 mb-1.5">{parseInline(line.replace(/^#{1}\s/, ""), i)}</h1>);
    } else if (/^#{2}\s/.test(line)) {
      nodes.push(<h2 key={i} className="text-sm font-bold text-foreground mt-3 mb-1.5">{parseInline(line.replace(/^#{2}\s/, ""), i)}</h2>);
    } else if (/^#{3}\s/.test(line)) {
      nodes.push(<h3 key={i} className="text-sm font-semibold text-foreground mt-2 mb-1">{parseInline(line.replace(/^#{3}\s/, ""), i)}</h3>);
    } else if (/^[-*]\s/.test(line)) {
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^[-*]\s/.test(lines[i].trimEnd())) {
        const txt = lines[i].trimEnd().replace(/^[-*]\s/, "");
        items.push(<li key={i} className="leading-relaxed">{parseInline(txt, i)}</li>);
        i++;
      }
      nodes.push(<ul key={`ul${i}`} className="list-disc list-outside ml-4 space-y-1 mb-2">{items}</ul>);
      continue;
    } else if (/^\d+\.\s/.test(line)) {
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i].trimEnd())) {
        const txt = lines[i].trimEnd().replace(/^\d+\.\s/, "");
        items.push(<li key={i} className="leading-relaxed">{parseInline(txt, i)}</li>);
        i++;
      }
      nodes.push(<ol key={`ol${i}`} className="list-decimal list-outside ml-4 space-y-1 mb-2">{items}</ol>);
      continue;
    } else if (/^>\s/.test(line)) {
      nodes.push(<blockquote key={i} className="border-l-2 border-border pl-3 text-muted-foreground italic my-2">{parseInline(line.replace(/^>\s/, ""), i)}</blockquote>);
    } else if (/^---+$/.test(line.trim())) {
      nodes.push(<hr key={i} className="border-border/60 my-3" />);
    } else if (line.trim() === "") {
      // skip blank lines
    } else {
      nodes.push(<p key={i} className="mb-2 leading-relaxed">{parseInline(line, i)}</p>);
    }
    i++;
  }
  return <>{nodes}</>;
}
