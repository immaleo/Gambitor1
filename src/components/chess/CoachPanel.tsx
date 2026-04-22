import { useEffect, useRef, useState } from "react";
import { ArrowRight, Loader2, Sparkles, Lightbulb, RotateCcw, Feather } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MoveQualityBadge } from "./MoveQualityBadge";
import type { AnnotatedMove } from "@/lib/sample-game";

interface CoachPanelProps {
  move?: AnnotatedMove;
  showingBetter: boolean;
  onShowBetter: () => void;
  onReset: () => void;
  isAnalyzing?: boolean;
}

export function CoachPanel({
  move,
  showingBetter,
  onShowBetter,
  onReset,
  isAnalyzing = false,
}: CoachPanelProps) {
  const [thinking, setThinking] = useState(false);
  const lastPly = useRef<number | undefined>(move?.ply);

  useEffect(() => {
    if (move?.ply !== lastPly.current) {
      lastPly.current = move?.ply;
      setThinking(true);
      const t = setTimeout(() => setThinking(false), 750);
      return () => clearTimeout(t);
    }
  }, [move?.ply]);

  return (
    <div
      className="relative overflow-hidden rounded-md border-2 border-[color:var(--walnut)] shadow-[var(--shadow-card)]"
      style={{ background: "var(--gradient-parchment)" }}
    >
      {/* Top "letterhead" strip */}
      <div
        className="flex items-center gap-3 border-b-2 border-double border-[color:var(--walnut)] px-5 py-3"
        style={{ background: "var(--gradient-coach)" }}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[color:var(--gold)] bg-parchment text-walnut shadow-inner">
          <Feather className="h-5 w-5" />
        </div>
        <div className="flex flex-col">
          <span className="font-[family-name:var(--font-display)] text-base font-bold text-parchment">
            Coach Magnus
          </span>
          <span className="text-[10px] uppercase tracking-[0.3em] text-parchment/80">
            Resident Grandmaster
          </span>
        </div>
        {move && (
          <span className="ml-auto rounded-sm border border-[color:var(--gold)]/60 bg-parchment/90 px-2.5 py-1 font-mono text-xs font-bold text-ink shadow-sm">
            {move.san}
          </span>
        )}
      </div>

      <div className="p-5">
        {!move ? (
          <EmptyState />
        ) : thinking || isAnalyzing || move.pending ? (
          <ThinkingState />
        ) : (
          <ReadyState
            move={move}
            showingBetter={showingBetter}
            onShowBetter={onShowBetter}
            onReset={onReset}
          />
        )}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-sm border border-dashed border-border bg-background/40 p-6 text-center">
      <Lightbulb className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
      <p className="font-serif text-sm italic text-muted-foreground">
        Click any piece to see its legal moves, drag to play, or pick a move from the
        history. I&apos;ll annotate it in proper style.
      </p>
    </div>
  );
}

function ThinkingState() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 font-serif text-xs italic text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>The coach is consulting his notes…</span>
      </div>
      <Skeleton className="h-7 w-32 rounded-full" />
      <div className="space-y-2 rounded-sm border border-border bg-background/40 p-4">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-11/12" />
        <Skeleton className="h-3 w-10/12" />
        <Skeleton className="h-3 w-3/4" />
      </div>
      <Skeleton className="h-9 w-full rounded-sm" />
    </div>
  );
}

function ReadyState({
  move,
  showingBetter,
  onShowBetter,
  onReset,
}: {
  move: AnnotatedMove;
  showingBetter: boolean;
  onShowBetter: () => void;
  onReset: () => void;
}) {
  const hasBetter = !!move.better;
  const explanation = showingBetter && move.better ? move.better.why : move.coachNote;

  // Extra flavor: produce a second, longer paragraph
  const longForm = buildLongForm(move, showingBetter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <MoveQualityBadge quality={move.quality} size="lg" />
        {showingBetter && move.better && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-q-best/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-q-best ring-1 ring-q-best/50">
            <ArrowRight className="h-3 w-3" /> Better: {move.better.san}
          </span>
        )}
      </div>

      {/* Letter-style body */}
      <article
        className="relative rounded-sm border border-border bg-background/60 p-5 shadow-[var(--shadow-inset)]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(180deg, transparent 0, transparent 27px, oklch(0.72 0.06 70 / 0.25) 28px)",
        }}
      >
        <p className="font-serif text-[15px] leading-7 text-foreground first-letter:float-left first-letter:mr-2 first-letter:font-[family-name:var(--font-display)] first-letter:text-4xl first-letter:font-bold first-letter:leading-none first-letter:text-accent">
          {explanation}
        </p>
        <p className="mt-3 font-serif text-[14px] leading-7 text-foreground/90">
          {longForm}
        </p>
        <div className="mt-4 flex items-center justify-end gap-2 font-serif text-xs italic text-muted-foreground">
          <span>— Yours in caïssa,</span>
          <span className="font-[family-name:var(--font-display)] text-base not-italic text-accent">
            Magnus
          </span>
        </div>
      </article>

      {hasBetter && (
        <div className="flex flex-col gap-2 sm:flex-row">
          {!showingBetter ? (
            <Button onClick={onShowBetter} className="flex-1 gap-2" variant="default">
              <Lightbulb className="h-4 w-4" /> Show Better Move
            </Button>
          ) : (
            <Button onClick={onReset} variant="secondary" className="flex-1 gap-2">
              <RotateCcw className="h-4 w-4" /> Hide hint
            </Button>
          )}
        </div>
      )}

      {!hasBetter && (
        <div className="flex items-center gap-2 rounded-sm border border-border bg-background/40 px-3 py-2 font-serif text-xs italic text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-q-best" />
          <span>No improvement found — this move stands on its own merits.</span>
        </div>
      )}
    </div>
  );
}

function buildLongForm(move: AnnotatedMove, showingBetter: boolean): string {
  if (showingBetter && move.better) {
    const line = move.better.pv ? ` Engine line: ${move.better.pv}.` : "";
    return `Observe how ${move.better.san} keeps the initiative firmly in hand. Where ${move.san} conceded a half-tempo, ${move.better.san} harmonises the pieces and improves your future tactical options.${line}`;
  }
  const future = move.futureLine ? ` Likely continuation: ${move.futureLine}.` : "";
  const loss =
    typeof move.evalLossCp === "number"
      ? ` The move gives up roughly ${(move.evalLossCp / 100).toFixed(2)} pawns compared with the engine's top line.`
      : "";
  switch (move.quality) {
    case "brilliant":
      return `A move of rare quality — the sort that would earn an exclamation in the tournament bulletin. The engine confirms your tactical foresight and long-term positional upside.${future}`;
    case "blunder":
      return `Alas, this is the kind of move that turns a promising middlegame into an uphill struggle.${loss}${future} The recovery now requires accurate defense over several forcing moves.`;
    case "inaccuracy":
      return `Not a tragedy — merely a missed opportunity.${loss}${future} Reassess king safety and piece activity before committing to your next plan.`;
    case "book":
      return `Theory, pure and simple. This move has been played thousands of times by masters because it is both safe and flexible.${future}`;
    default:
      return `A sensible continuation. The engine finds no serious objection, and the position retains its essential character.${future}`;
  }
}
