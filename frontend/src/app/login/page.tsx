"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { getDefaultDashboardPath } from "@/lib/authRouting";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("org@demo.edu");
  const [password, setPassword] = useState("org123456");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { token } = await api.login(email, password);
      localStorage.setItem("token", token);
      const profile = await api.getProfile();
      router.push(getDefaultDashboardPath(profile.role));
    } catch (err) {
      const apiErr = err as { message?: string | string[]; statusCode?: number };
      const msg = apiErr.message;
      setError(
        Array.isArray(msg)
          ? msg.join(", ")
          : msg ?? (err instanceof TypeError ? "无法连接服务器，请确认后端已启动" : "登录失败"),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white font-bold">
              云
            </div>
            <span className="text-xl font-semibold">校园云</span>
          </Link>
          <p className="mt-4 text-slate-600">登录管理后台</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
        >
          {error && (
            <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}

          <label className="block text-sm font-medium text-slate-700">
            邮箱
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              required
            />
          </label>

          <label className="mt-4 block text-sm font-medium text-slate-700">
            密码
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              required
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="mt-6 w-full rounded-lg bg-blue-600 py-2.5 font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? "登录中..." : "登录"}
          </button>

          <div className="mt-6 rounded-lg bg-slate-50 p-4 text-xs text-slate-500">
            <p className="font-medium text-slate-700">演示账号</p>
            <p className="mt-1">平台管理员：admin@campuscloud.com / admin123456</p>
            <p>学校管理员：school@demo.edu / school123456</p>
            <p>社团管理员：org@demo.edu / org123456</p>
          </div>
        </form>
      </div>
    </div>
  );
}
