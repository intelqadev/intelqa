"use client";
import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

/** "exam", "CA" or "Post-UTME", as paper titles say it: "MTH 101, 2023/2024 exam". */
export const EXAM = (t: string) => (t === "post_utme" ? "Post-UTME" : t === "test" ? "CA" : "exam");

/** Dashed drop area (K6, K20): drop files or tap to choose them. */
export function DropZone({ title, sub, accept, multiple = true, onFiles, disabled }: { title: ReactNode; sub: ReactNode; accept?: string; multiple?: boolean; onFiles: (files: File[]) => void; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      onClick={() => !disabled && ref.current?.click()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          ref.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled && e.dataTransfer.files.length) onFiles(Array.from(e.dataTransfer.files));
      }}
      className={`flex cursor-pointer flex-col items-center gap-2 rounded-[18px] border-[1.5px] border-dashed px-6 py-9 text-center transition-colors duration-[120ms] focus-visible:outline-2 focus-visible:outline-ink ${over ? "border-ink bg-raised" : "border-line hover:bg-raised"}`}
    >
      <Icon name="download" size={26} />
      <strong className="text-[16px]">{title}</strong>
      <span className="text-[14px] text-ink2">{sub}</span>
      <input
        ref={ref}
        type="file"
        hidden
        multiple={multiple}
        accept={accept}
        onChange={(e) => {
          if (e.target.files?.length) onFiles(Array.from(e.target.files));
          e.target.value = "";
        }}
      />
    </div>
  );
}

/** Grey note with an icon (K18, K20): "Students have sat this quiz…". */
export function Note({ glyph = "info", children }: { glyph?: Parameters<typeof Icon>[0]["name"]; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-[14px] bg-raised px-4 py-3.5 text-[14px] leading-snug text-ink">
      <span className="mt-px flex-none"><Icon name={glyph} size={18} /></span>
      <span>{children}</span>
    </div>
  );
}

export function mb(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
