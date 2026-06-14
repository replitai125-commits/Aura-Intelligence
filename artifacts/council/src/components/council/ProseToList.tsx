import { cn } from "@/lib/utils";

interface ProseToListProps {
  text: string;
  className?: string;
  itemClassName?: string;
  threshold?: number;
}

export function ProseToList({ text, className, itemClassName, threshold = 200 }: ProseToListProps) {
  if (!text) return null;

  if (text.length <= threshold) {
    return <p className={cn("text-sm text-foreground/85 leading-relaxed", className)}>{text}</p>;
  }

  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);

  if (sentences.length <= 1) {
    return <p className={cn("text-sm text-foreground/85 leading-relaxed", className)}>{text}</p>;
  }

  return (
    <ul className={cn("space-y-2", className)}>
      {sentences.map((sentence, i) => (
        <li key={i} className={cn("flex items-start gap-2 text-sm text-foreground/85 leading-relaxed", itemClassName)}>
          <span className="text-primary/60 mt-1.5 shrink-0 text-[10px]">▸</span>
          <span>{sentence}</span>
        </li>
      ))}
    </ul>
  );
}
