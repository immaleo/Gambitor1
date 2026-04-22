import type { MoveQuality } from "@/lib/sample-game";
import { cn } from "@/lib/utils";
import {
  Sparkles,
  Star,
  CheckCircle2,
  ThumbsUp,
  Smile,
  BookOpen,
  AlertTriangle,
  AlertOctagon,
  XOctagon,
  EyeOff,
} from "lucide-react";

type Cfg = {
  label: string;
  // tailwind background utility (defined via tokens in styles.css)
  bg: string;
  fg: string;
  ring: string;
  Icon: React.ComponentType<{ className?: string }>;
};

const CONFIG: Record<MoveQuality, Cfg> = {
  brilliant:  { label: "Brilliant",  bg: "bg-q-brilliant",  fg: "text-background", ring: "ring-q-brilliant/40",  Icon: Sparkles },
  great:      { label: "Great",      bg: "bg-q-great",      fg: "text-white",      ring: "ring-q-great/50",      Icon: Star },
  best:       { label: "Best",       bg: "bg-q-best",       fg: "text-background", ring: "ring-q-best/40",       Icon: CheckCircle2 },
  excellent:  { label: "Excellent",  bg: "bg-q-excellent",  fg: "text-background", ring: "ring-q-excellent/40",  Icon: ThumbsUp },
  good:       { label: "Good",       bg: "bg-q-good",       fg: "text-background", ring: "ring-q-good/30",       Icon: Smile },
  book:       { label: "Book",       bg: "bg-q-book",       fg: "text-background", ring: "ring-q-book/30",       Icon: BookOpen },
  inaccuracy: { label: "Inaccuracy", bg: "bg-q-inaccuracy", fg: "text-background", ring: "ring-q-inaccuracy/40", Icon: AlertTriangle },
  mistake:    { label: "Mistake",    bg: "bg-q-mistake",    fg: "text-background", ring: "ring-q-mistake/40",    Icon: AlertOctagon },
  blunder:    { label: "Blunder",    bg: "bg-q-blunder",    fg: "text-white",      ring: "ring-q-blunder/50",    Icon: XOctagon },
  miss:       { label: "Miss",       bg: "bg-q-miss",       fg: "text-white",      ring: "ring-q-miss/50",       Icon: EyeOff },
};

export function getQualityConfig(quality: MoveQuality) {
  return CONFIG[quality];
}

export function MoveQualityDot({ quality, className }: { quality: MoveQuality; className?: string }) {
  const cfg = CONFIG[quality];
  return (
    <span
      title={cfg.label}
      className={cn("inline-block h-2.5 w-2.5 rounded-full ring-2", cfg.bg, cfg.ring, className)}
    />
  );
}

interface BadgeProps {
  quality: MoveQuality;
  size?: "sm" | "md" | "lg";
  showIcon?: boolean;
  className?: string;
}

export function MoveQualityBadge({ quality, size = "md", showIcon = true, className }: BadgeProps) {
  const cfg = CONFIG[quality];
  const { Icon } = cfg;
  const sizing =
    size === "lg"
      ? "px-3.5 py-1.5 text-sm gap-2"
      : size === "sm"
      ? "px-2 py-0.5 text-[10px] gap-1"
      : "px-2.5 py-1 text-xs gap-1.5";
  const iconSize = size === "lg" ? "h-4 w-4" : size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-bold uppercase tracking-wide shadow-sm ring-1",
        cfg.bg,
        cfg.fg,
        cfg.ring,
        sizing,
        className,
      )}
    >
      {showIcon && <Icon className={iconSize} />}
      {cfg.label}
    </span>
  );
}
