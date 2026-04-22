import type { MoveQuality } from "./sample-game";

export const EVALUATION_DICTIONARY: Record<
  MoveQuality,
  {
    id: MoveQuality;
    label: string;
    color: string;
    stampUrl: string;
    descriptionContext: string;
  }
> = {
  book: {
    id: "book",
    label: "Book Move",
    color: "#a88762",
    stampUrl: "/assets/stamps/vintage-book.png",
    descriptionContext: "A standard opening move following established chess theory.",
  },
  brilliant: {
    id: "brilliant",
    label: "Brilliant",
    color: "#1baca6",
    stampUrl: "/assets/stamps/vintage-brilliant.png",
    descriptionContext: "A spectacular sacrifice or forcing move that drastically improves the position.",
  },
  great: {
    id: "great",
    label: "Great Move",
    color: "#5c8bb0",
    stampUrl: "/assets/stamps/vintage-great.png",
    descriptionContext:
      "A critical and difficult-to-find move that completely shifts the momentum or saves a lost position.",
  },
  best: {
    id: "best",
    label: "Best Move",
    color: "#81b64c",
    stampUrl: "/assets/stamps/vintage-best.png",
    descriptionContext: "The optimal move according to the engine.",
  },
  excellent: {
    id: "excellent",
    label: "Excellent",
    color: "#96bc4b",
    stampUrl: "/assets/stamps/vintage-excellent.png",
    descriptionContext: "A very strong move, nearly as good as the best move.",
  },
  good: {
    id: "good",
    label: "Good",
    color: "#96babd",
    stampUrl: "/assets/stamps/vintage-good.png",
    descriptionContext: "A solid move, though better alternatives existed.",
  },
  inaccuracy: {
    id: "inaccuracy",
    label: "Inaccuracy",
    color: "#f7c045",
    stampUrl: "/assets/stamps/vintage-inaccuracy.png",
    descriptionContext: "A suboptimal move that subtly worsens your position.",
  },
  mistake: {
    id: "mistake",
    label: "Mistake",
    color: "#e58f2a",
    stampUrl: "/assets/stamps/vintage-mistake.png",
    descriptionContext: "A poor move that significantly drops your evaluation.",
  },
  blunder: {
    id: "blunder",
    label: "Blunder",
    color: "#ca3431",
    stampUrl: "/assets/stamps/vintage-blunder.png",
    descriptionContext: "A critical error, often hanging a piece or allowing a mate.",
  },
  miss: {
    id: "miss",
    label: "Miss",
    color: "#ff7769",
    stampUrl: "/assets/stamps/vintage-miss.png",
    descriptionContext: "You missed a tactical opportunity to gain a major advantage.",
  },
};
