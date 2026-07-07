import { OrgPortalHeader } from "@/components/site/OrgPortalHeader";
import { OrgPortalFooter } from "@/components/site/OrgPortalFooter";
import { getOrgSiteContext } from "@/lib/org-site";

interface OrgSiteLayoutProps {
  children: React.ReactNode;
  params: Promise<{ schoolCode: string; orgSlug: string }>;
}

export default async function OrgSiteLayout({ children, params }: OrgSiteLayoutProps) {
  const { schoolCode, orgSlug } = await params;
  const ctx = await getOrgSiteContext(schoolCode, orgSlug);

  if (!ctx) {
    return <div className="min-h-screen bg-[#f5f7fa]">{children}</div>;
  }

  return (
    <div className="portal-site flex min-h-screen flex-col bg-[#f5f7fa]">
      <OrgPortalHeader ctx={ctx} />
      <main className="flex-1">{children}</main>
      <OrgPortalFooter ctx={ctx} />
    </div>
  );
}
