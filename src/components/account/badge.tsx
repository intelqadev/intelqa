"use client";
import { Icon } from "@/components/ui/icon";

/** Each badge keeps one colour; ones not earned yet are a faded version with a grey icon. */
const COLOURS = ["#9CDBFF", "#FF8A70", "#FFD96E", "#B1E4CA", "#C9EBFF", "#FFC2B0"];

export function BadgeDot({ glyph, earned, index, size = 72, name }: { glyph: string; earned: boolean; index: number; size?: number; name?: string }) {
  return (
    <span
      className="flex flex-none items-center justify-center rounded-full"
      style={{ width: size, height: size, background: COLOURS[index % COLOURS.length], opacity: earned ? 1 : 0.35 }}
      role={name ? "img" : undefined}
      aria-label={name ? `${name}${earned ? "" : ", not earned yet"}` : undefined}
      aria-hidden={name ? undefined : true}
    >
      <Icon name={glyph} size={size * 0.44} color={earned ? "#0C2947" : "#627181"} />
    </span>
  );
}
