import type { MoveQuality } from "@/lib/sample-game";
import { cn } from "@/lib/utils";

import brilliantImg from "@/assets/stamps/brilliant.png";
import greatImg from "@/assets/stamps/great.png";
import bestImg from "@/assets/stamps/best.png";
import excellentImg from "@/assets/stamps/excellent.png";
import goodImg from "@/assets/stamps/good.png";
import bookImg from "@/assets/stamps/book.png";
import inaccuracyImg from "@/assets/stamps/inaccuracy.png";
import mistakeImg from "@/assets/stamps/mistake.png";
import blunderImg from "@/assets/stamps/blunder.png";
import missImg from "@/assets/stamps/miss.png";

const STAMP_IMAGES: Record<MoveQuality, string> = {
  brilliant: brilliantImg,
  great: greatImg,
  best: bestImg,
  excellent: excellentImg,
  good: goodImg,
  book: bookImg,
  inaccuracy: inaccuracyImg,
  mistake: mistakeImg,
  blunder: blunderImg,
  miss: missImg,
};

const STAMP_LABELS: Record<MoveQuality, string> = {
  brilliant: "Brilliant",
  great: "Great",
  best: "Best",
  excellent: "Excellent",
  good: "Good",
  book: "Book",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
  miss: "Miss",
};

interface StampProps {
  quality: MoveQuality;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_MAP: Record<NonNullable<StampProps["size"]>, string> = {
  xs: "h-5 w-5",
  sm: "h-6 w-6",
  md: "h-8 w-8",
  lg: "h-10 w-10",
  xl: "h-14 w-14",
};

export function MoveQualityStamp({ quality, size = "sm", className }: StampProps) {
  return (
    <img
      src={STAMP_IMAGES[quality]}
      alt={`${STAMP_LABELS[quality]} stamp`}
      title={STAMP_LABELS[quality]}
      width={64}
      height={64}
      loading="lazy"
      className={cn(
        "shrink-0 select-none object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.25)]",
        SIZE_MAP[size],
        className,
      )}
      draggable={false}
    />
  );
}

export function getStampLabel(quality: MoveQuality): string {
  return STAMP_LABELS[quality];
}

export function getStampImage(quality: MoveQuality): string {
  return STAMP_IMAGES[quality];
}
