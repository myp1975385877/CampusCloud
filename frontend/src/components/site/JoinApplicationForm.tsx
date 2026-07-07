"use client";

import { useState } from "react";
import { api } from "@/lib/api";

interface JoinApplicationFormProps {
  schoolId: string;
  slug: string;
  orgName: string;
  primary: string;
}

const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100";

export function JoinApplicationForm({
  schoolId,
  slug,
  orgName,
  primary,
}: JoinApplicationFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState("");
  const [grade, setGrade] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await api.submitJoinApplication(schoolId, slug, {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        department: department.trim() || undefined,
        grade: grade.trim() || undefined,
        message: message.trim() || undefined,
      });
      setSuccess(true);
    } catch (err) {
      setError((err as { message?: string }).message ?? "提交失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-6 py-10 text-center">
        <div className="text-4xl">✅</div>
        <h2 className="mt-4 text-xl font-bold text-emerald-800">申请已提交</h2>
        <p className="mt-2 text-sm text-emerald-700">
          感谢你对 {orgName} 的关注！我们会在审核通过后通过邮箱通知你。
        </p>
        <p className="mt-4 text-xs text-emerald-600">
          审核通过后，可使用邮箱登录后台，初始密码为 123456，请登录后及时修改。
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="姓名" required>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="请输入真实姓名"
            className={inputClass}
          />
        </Field>
        <Field label="邮箱" required>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="用于接收审核结果与登录"
            className={inputClass}
          />
        </Field>
        <Field label="手机号">
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="选填，便于联系"
            className={inputClass}
          />
        </Field>
        <Field label="院系 / 专业">
          <input
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="如：计算机学院"
            className={inputClass}
          />
        </Field>
        <Field label="年级">
          <input
            type="text"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            placeholder="如：2024 级"
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="自我介绍 / 加入理由">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          placeholder="简单介绍自己，或说明为什么想加入本组织（选填）"
          className={`${inputClass} resize-y`}
        />
      </Field>

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60 sm:w-auto sm:px-10"
        style={{ backgroundColor: primary }}
      >
        {submitting ? "提交中…" : "提交申请"}
      </button>
    </form>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}
