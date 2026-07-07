import {
  getRichTextPlainText,
  isRichTextEmpty,
} from "@/lib/rich-text";

interface RichTextContentProps {
  html?: string | null;
  className?: string;
}

export function RichTextContent({ html, className = "" }: RichTextContentProps) {
  if (!html || isRichTextEmpty(html)) return null;
  return (
    <div
      className={`rich-text-content ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function RichTextExcerpt({
  html,
  className = "",
  title,
}: {
  html?: string | null;
  className?: string;
  title?: string;
}) {
  const text = html ? getRichTextPlainText(html) : "";
  if (!text) return null;
  return (
    <p className={className} title={title ?? text}>
      {text}
    </p>
  );
}
