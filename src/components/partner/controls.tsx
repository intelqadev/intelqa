"use client";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

/** Dropdown styled like the kit's Field (52px, 14px radius, chevron on the right). */
export function Select({
  label,
  value,
  onChange,
  options,
  placeholder,
  disabled,
}: {
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className={`text-[14px] font-bold ${disabled ? "text-ink4" : "text-ink"}`}>{label}</span>
      <span className="relative flex items-center">
        <select
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className={`h-[52px] w-full appearance-none rounded-[14px] border-[1.5px] border-line bg-surface pr-12 pl-4 text-[16px] outline-none transition-colors duration-[120ms] focus:border-ink disabled:text-ink4 ${value ? "text-ink" : "text-ink4"}`}
        >
          {placeholder != null && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-4 text-ink2">
          <Icon name="chevD" size={20} />
        </span>
      </span>
    </label>
  );
}

/** Level chips (T4): navy when picked, grey when not. */
export function StageChips({ options, value, onChange }: { options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== o) : [...value, o])}
            className={`min-h-11 rounded-[12px] px-4 text-[14px] font-bold transition-colors duration-[120ms] ${on ? "bg-chip text-on-chip" : "bg-raised text-ink hover:bg-raised2"}`}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}
