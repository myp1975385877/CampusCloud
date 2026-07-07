import Link from "next/link";
import { JoinApplicationForm } from "@/components/site/JoinApplicationForm";
import { getOrgSiteContext } from "@/lib/org-site";

interface JoinPageProps {
  params: Promise<{ schoolCode: string; orgSlug: string }>;
}

export default async function JoinPage({ params }: JoinPageProps) {
  const { schoolCode, orgSlug } = await params;
  const ctx = await getOrgSiteContext(schoolCode, orgSlug);

  if (!ctx) {
    return (
      <div className="portal-container py-20 text-center text-slate-500">页面未找到</div>
    );
  }

  const { basePath, primary, schoolId, siteName } = ctx;

  return (
    <div className="portal-container py-8 sm:py-12">
      <nav className="mb-6 text-sm text-slate-500">
        <Link href={basePath} className="hover:text-blue-600">
          首页
        </Link>
        <span className="mx-2">/</span>
        <span className="text-slate-800">加入我们</span>
      </nav>

      <div className="mx-auto max-w-2xl">
        <div className="mb-8 border-b-2 pb-3" style={{ borderColor: primary }}>
          <h1 className="text-2xl font-bold text-slate-900">加入我们</h1>
          <p className="mt-1 text-sm text-slate-500">
            填写以下信息提交招新申请，{siteName} 管理员审核通过后会通知你
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <JoinApplicationForm
            schoolId={schoolId}
            slug={orgSlug}
            orgName={siteName}
            primary={primary}
          />
        </div>

        <p className="mt-6 text-center text-sm text-slate-500">
          已是组织成员？
          <Link href="/login" className="ml-1 font-medium hover:underline" style={{ color: primary }}>
            前往管理登录
          </Link>
        </p>
      </div>
    </div>
  );
}
