export interface OrgSiteFooterConfig {
  /** 页脚第一栏简介，留空则使用组织简介 */
  intro?: string;
  /** 「联系我们」标题 */
  contactTitle?: string;
  /** 联系信息，每行一条 */
  contactLines?: string[];
  /** 底部版权行，留空则自动生成 */
  copyright?: string;
}

export function defaultFooterContactLines(schoolCode: string): string[] {
  return [
    "办公地点：学生活动中心",
    "服务时间：周一至周五 9:00–17:00",
    `邮箱：union@${schoolCode.toLowerCase()}.edu`,
  ];
}

export function resolveOrgSiteFooter(input: {
  theme?: { footer?: OrgSiteFooterConfig } | null;
  description?: string | null;
  schoolCode: string;
  siteName: string;
  schoolName: string;
}) {
  const footer = input.theme?.footer;
  const year = new Date().getFullYear();
  const intro =
    footer?.intro?.trim() ||
    input.description?.trim() ||
    "致力于服务广大同学，丰富校园文化生活。";
  const contactTitle = footer?.contactTitle?.trim() || "联系我们";
  const contactLines =
    footer?.contactLines?.filter((line) => line.trim()).map((line) => line.trim()) ??
    defaultFooterContactLines(input.schoolCode);
  const copyright =
    footer?.copyright?.trim() ||
    `© ${year} ${input.siteName} · ${input.schoolName} 版权所有`;

  return { intro, contactTitle, contactLines, copyright };
}

export function parseFooterContactLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function formatFooterContactLines(lines: string[]): string {
  return lines.join("\n");
}
