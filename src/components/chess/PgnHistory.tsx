import { ScrollArea } from "@/components/ui/scroll-area";
import { MoveQualityStamp } from "./MoveQualityStamp";
import type { AnnotatedMove } from "@/lib/sample-game";
import { cn } from "@/lib/utils";
import { forwardRef, useEffect, useRef } from "react";

interface PgnHistoryProps {
  moves: AnnotatedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

export function PgnHistory({ moves, currentPly, onSelectPly }: PgnHistoryProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [currentPly]);

  const pairs: { num: number; white?: AnnotatedMove; black?: AnnotatedMove }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({ num: i / 2 + 1, white: moves[i], black: moves[i + 1] });
  }

  return (
    <ScrollArea className="h-[18rem] rounded-md border border-border bg-card/70 shadow-[var(--shadow-inset)]">
      {/* Header row */}
      <div className="sticky top-0 z-10 grid grid-cols-[2.5rem_1fr_1fr] items-center gap-0 border-b-2 border-double border-border bg-secondary/70 px-0 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground backdrop-blur">
        <span className="text-center">#</span>
        <span className="border-l border-border pl-3">White</span>
        <span className="border-l border-border pl-3">Black</span>
      </div>

      <div>
        {pairs.map((pair, idx) => (
          <div
            key={pair.num}
            className={cn(
              "grid grid-cols-[2.5rem_1fr_1fr] items-stretch border-b border-border/60",
              idx % 2 === 0 ? "bg-transparent" : "bg-secondary/30",
            )}
          >
            <span className="flex items-center justify-center border-r border-border/70 py-1 font-serif text-xs italic text-muted-foreground">
              {pair.num}.
            </span>
            <div className="border-r border-border/70 p-1">
              {pair.white ? (
                <MoveButton
                  move={pair.white}
                  active={currentPly === pair.white.ply}
                  onClick={() => onSelectPly(pair.white!.ply)}
                  ref={currentPly === pair.white.ply ? activeRef : undefined}
                />
              ) : (
                <span className="px-2 text-xs text-muted-foreground/60">—</span>
              )}
            </div>
            <div className="p-1">
              {pair.black ? (
                <MoveButton
                  move={pair.black}
                  active={currentPly === pair.black.ply}
                  onClick={() => onSelectPly(pair.black!.ply)}
                  ref={currentPly === pair.black.ply ? activeRef : undefined}
                />
              ) : (
                <span className="px-2 text-xs text-muted-foreground/60">—</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}

const MoveButton = forwardRef<
  HTMLButtonElement,
  { move: AnnotatedMove; active: boolean; onClick: () => void }
>(({ move, active, onClick }, ref) => {
  return (
    <button
      ref={ref}
      onClick={onClick}
      className={cn(
        "group flex w-full items-center gap-2 rounded-sm px-2 py-1 text-left font-serif text-sm transition-all",
        active
          ? "bg-primary text-primary-foreground shadow-sm ring-1 ring-accent"
          : "text-foreground hover:bg-accent/15",
      )}
    >
      {move.pending ? (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-border text-[10px] text-muted-foreground">
          ...
        </span>
      ) : (
        <MoveQualityStamp quality={move.quality} size="sm" />
      )}
      <span className="font-semibold tracking-wide">{move.san}</span>
    </button>
  );
});
MoveButton.displayName = "MoveButton";
