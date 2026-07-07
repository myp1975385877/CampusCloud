import { pinyin } from "pinyin-pro";

/**
 * 将组织名称转为网址标识：中文转拼音，英文/数字保留，以连字符连接。
 * 例：「摄影社」→ she-ying-she，「Demo摄影社」→ demo-she-ying-she
 */
export function nameToOrgSlug(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "";

  const segments: string[] = [];
  let current = "";
  let isChinese: boolean | null = null;

  const flush = () => {
    if (!current) return;
    if (isChinese) {
      const py = pinyin(current, { toneType: "none", separator: "-" });
      if (py) segments.push(py.toLowerCase());
    } else {
      const latin = current
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      if (latin) segments.push(latin);
    }
    current = "";
    isChinese = null;
  };

  for (const char of trimmed) {
    const ch = /[\u4e00-\u9fff]/.test(char);
    if (isChinese === null) {
      isChinese = ch;
      current = char;
    } else if (isChinese === ch) {
      current += char;
    } else {
      flush();
      isChinese = ch;
      current = char;
    }
  }
  flush();

  return segments
    .join("-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}
