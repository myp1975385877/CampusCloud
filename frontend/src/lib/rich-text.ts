export function isRichTextEmpty(html: string) {
  return !html.replace(/<[^>]+>/g, "").trim();
}

export function getRichTextPlainText(html: string) {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
