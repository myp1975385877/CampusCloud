"use client";

import { useEffect, useState } from "react";
import { resolveUserAvatarUrl } from "@/lib/org-site";

interface MemberAvatarProps {
  name: string;
  avatar?: string | null;
  size?: number;
  className?: string;
  primary?: string;
}

export function MemberAvatar({
  name,
  avatar,
  size = 36,
  className = "",
  primary = "#64748b",
}: MemberAvatarProps) {
  const url = resolveUserAvatarUrl(avatar);
  const initial = name?.trim()?.charAt(0)?.toUpperCase() || "?";
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [avatar, url]);

  if (url && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={name}
        width={size}
        height={size}
        onError={() => setFailed(true)}
        className={`shrink-0 rounded-full object-cover bg-slate-100 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ${className}`}
      style={{ width: size, height: size, backgroundColor: primary }}
      aria-hidden
    >
      {initial}
    </span>
  );
}
