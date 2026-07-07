export function getOrgSitePath(schoolCode: string, orgSlug: string) {
  return `/site/${schoolCode}/${orgSlug}`;
}

export function getOrgSiteUrl(schoolCode: string, orgSlug: string) {
  if (typeof window !== "undefined") {
    return `${window.location.origin}${getOrgSitePath(schoolCode, orgSlug)}`;
  }
  return getOrgSitePath(schoolCode, orgSlug);
}
