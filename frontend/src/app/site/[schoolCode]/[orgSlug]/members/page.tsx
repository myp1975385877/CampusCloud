import { getOrgSiteContext } from "@/lib/org-site";
import { TeamShowcaseBoard } from "@/components/site/TeamShowcaseBoard";

interface MembersPageProps {
  params: Promise<{ schoolCode: string; orgSlug: string }>;
}

export default async function MembersPage({ params }: MembersPageProps) {
  const { schoolCode, orgSlug } = await params;
  const ctx = await getOrgSiteContext(schoolCode, orgSlug);

  if (!ctx) {
    return (
      <div className="portal-container py-20 text-center text-slate-500">页面未找到</div>
    );
  }

  const { basePath, primary, primaryDark, siteName, org } = ctx;
  const members = org.members ?? [];

  return (
    <TeamShowcaseBoard
      members={members}
      siteName={siteName}
      basePath={basePath}
      primary={primary}
      primaryDark={primaryDark}
    />
  );
}
