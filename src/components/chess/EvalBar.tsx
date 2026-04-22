interface EvalBarProps {
  evalCp: number; // centipawns from white's perspective
}

export function EvalBar({ evalCp }: EvalBarProps) {
  const clamped = Math.max(-1000, Math.min(1000, evalCp));
  const whitePct = 50 + (clamped / 1000) * 45;

  const displayEval = (evalCp / 100).toFixed(1);
  const advantage = evalCp >= 0 ? `+${displayEval}` : displayEval;

  return (
    <div className="flex h-full flex-col items-center gap-2">
      <div className="font-serif text-xs font-bold italic text-muted-foreground">
        {evalCp >= 0 ? advantage : ""}
      </div>
      <div
        className="relative w-6 flex-1 overflow-hidden rounded-sm border-2 border-[#3b2a1a] shadow-[var(--shadow-inset)]"
        style={{ backgroundColor: "#2a1d11" }}
      >
        {/* White side fills from the bottom */}
        <div
          className="absolute bottom-0 left-0 right-0 transition-all duration-500 ease-out"
          style={{ height: `${whitePct}%`, backgroundColor: "#f3e6c8" }}
        />
        {/* midline */}
        <div className="absolute left-0 right-0 top-1/2 h-px bg-[#6b4a2b]" />
      </div>
      <div className="font-serif text-xs font-bold italic text-muted-foreground">
        {evalCp < 0 ? advantage : ""}
      </div>
    </div>
  );
}
