"use client";

import { useEffect, useRef, useState } from "react";

interface EditableMemberFieldProps {
  value?: string | null;
  placeholder?: string;
  options?: string[];
  disabled?: boolean;
  onSave: (value: string) => Promise<void>;
}

export function EditableMemberField({
  value,
  placeholder = "点击编辑",
  options = [],
  disabled = false,
  onSave,
}: EditableMemberFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!editing) setDraft(value ?? "");
  }, [value, editing]);

  useEffect(() => {
    if (!editing) return;
    if (options.length > 0) selectRef.current?.focus();
    else inputRef.current?.focus();
  }, [editing, options.length]);

  async function commit(next?: string) {
    const val = (next ?? draft).trim();
    const prev = (value ?? "").trim();
    if (val === prev) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await onSave(val);
      setEditing(false);
    } catch {
      setDraft(value ?? "");
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    setDraft(value ?? "");
    setEditing(false);
  }

  if (disabled) {
    return <span className="text-slate-600">{value?.trim() || "-"}</span>;
  }

  if (editing) {
    if (options.length > 0) {
      return (
        <select
          ref={selectRef}
          value={draft}
          disabled={saving}
          onChange={(e) => void commit(e.target.value)}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              cancel();
            }
          }}
          className="w-full min-w-[100px] rounded border border-blue-300 px-2 py-1 text-sm outline-none ring-2 ring-blue-100"
        >
          <option value="">（无）</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
          {value && !options.includes(value) && (
            <option value={value}>{value}（当前）</option>
          )}
        </select>
      );
    }

    return (
      <div className="min-w-[120px]">
        <input
          ref={inputRef}
          type="text"
          value={draft}
          disabled={saving}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void commit();
            }
            if (e.key === "Escape") {
              e.preventDefault();
              cancel();
            }
          }}
          className="w-full min-w-[100px] rounded border border-blue-300 px-2 py-1 text-sm outline-none ring-2 ring-blue-100"
          placeholder={placeholder}
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="group -mx-1 min-w-[80px] rounded px-1 py-0.5 text-left hover:bg-blue-50"
      title="点击编辑"
    >
      {value?.trim() ? (
        <span className="text-slate-700 group-hover:text-blue-700">{value}</span>
      ) : (
        <span className="text-slate-400 group-hover:text-blue-600">{placeholder}</span>
      )}
    </button>
  );
}
