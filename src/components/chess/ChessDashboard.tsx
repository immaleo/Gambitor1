import { useCallback, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { ResponsiveBoard } from "./ResponsiveBoard";
import { cn } from "@/lib/utils";

import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ClipboardPaste,
  ScrollText,
  BarChart3,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { EvalBar } from "./EvalBar";
import { PgnHistory } from "./PgnHistory";
import { CoachPanel } from "./CoachPanel";
import { MoveQualityBadge } from "./MoveQualityBadge";
import { MoveQualityStamp } from "./MoveQualityStamp";
import {
  type AnnotatedMove,
  type MoveQuality,
} from "@/lib/sample-game";
import { analyzePgnWithStockfish, analyzePlayedMoveWithStockfish } from "@/lib/stockfish-analysis";

function fenAtPly(moves: AnnotatedMove[], ply: number) {
  const game = new Chess();
  for (let i = 0; i < ply && i < moves.length; i++) {
    try {
      game.move(moves[i].san);
    } catch {
      // ignore
    }
  }
  return game.fen();
}

function destinationSquareAtPly(moves: AnnotatedMove[], ply: number): string | null {
  if (ply <= 0) return null;
  const game = new Chess();
  for (let i = 0; i < ply && i < moves.length; i++) {
    try {
      game.move(moves[i].san);
    } catch {
      return null;
    }
  }
  const history = game.history({ verbose: true }) as Array<{ to: string }>;
  const last = history[history.length - 1];
  return last?.to ?? null;
}

export function ChessDashboard() {
  const [moves, setMoves] = useState<AnnotatedMove[]>([]);
  const [currentPly, setCurrentPly] = useState<number>(0);
  const [showingBetter, setShowingBetter] = useState(false);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [analysisStatus, setAnalysisStatus] = useState<string>("Ready");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isPgnDialogOpen, setIsPgnDialogOpen] = useState(false);
  const [pgnInput, setPgnInput] = useState("");
  const isFreePlay = useRef(false);

  const fen = useMemo(() => fenAtPly(moves, currentPly), [moves, currentPly]);
  const activeMove = currentPly > 0 ? moves[currentPly - 1] : undefined;
  const evalCp = activeMove?.evalCp ?? 0;
  const stampSquare = useMemo(
    () => destinationSquareAtPly(moves, currentPly),
    [moves, currentPly],
  );

  const legalTargets = useMemo<string[]>(() => {
    if (!selectedSquare) return [];
    try {
      const verbose = new Chess(fen).moves({ square: selectedSquare as never, verbose: true }) as Array<{
        to: string;
        captured?: string;
      }>;
      return verbose.map((m) => m.to);
    } catch {
      return [];
    }
  }, [selectedSquare, fen]);

  const legalCaptures = useMemo<Set<string>>(() => {
    if (!selectedSquare) return new Set();
    try {
      const verbose = new Chess(fen).moves({ square: selectedSquare as never, verbose: true }) as Array<{
        to: string;
        captured?: string;
      }>;
      return new Set(verbose.filter((m) => m.captured).map((m) => m.to));
    } catch {
      return new Set();
    }
  }, [selectedSquare, fen]);

  const customSquareStyles = useMemo<Record<string, React.CSSProperties>>(() => {
    const styles: Record<string, React.CSSProperties> = {};
    if (selectedSquare) {
      styles[selectedSquare] = {
        background:
          "radial-gradient(circle, rgba(212, 175, 55, 0.55) 0%, rgba(212, 175, 55, 0.25) 80%)",
        boxShadow: "inset 0 0 0 3px rgba(212, 175, 55, 0.9)",
      };
    }
    for (const sq of legalTargets) {
      if (legalCaptures.has(sq)) {
        styles[sq] = {
          background:
            "radial-gradient(circle, transparent 58%, rgba(80, 30, 10, 0.55) 60%, rgba(80, 30, 10, 0.55) 72%, transparent 74%)",
        };
      } else {
        styles[sq] = {
          background:
            "radial-gradient(circle, rgba(40, 25, 10, 0.45) 22%, transparent 24%)",
        };
      }
    }
    return styles;
  }, [selectedSquare, legalTargets, legalCaptures]);

  const customArrows = useMemo<Array<[string, string, string?]>>(() => {
    if (!showingBetter || !activeMove?.better) return [];
    return [[activeMove.better.from, activeMove.better.to, "rgb(34, 139, 34)"]];
  }, [showingBetter, activeMove]);

  const goStart = useCallback(() => {
    setCurrentPly(0);
    setShowingBetter(false);
    setSelectedSquare(null);
  }, []);
  const goPrev = useCallback(() => {
    setCurrentPly((p) => Math.max(0, p - 1));
    setShowingBetter(false);
    setSelectedSquare(null);
  }, []);
  const goNext = useCallback(() => {
    setCurrentPly((p) => Math.min(moves.length, p + 1));
    setShowingBetter(false);
    setSelectedSquare(null);
  }, [moves.length]);
  const goEnd = useCallback(() => {
    setCurrentPly(moves.length);
    setShowingBetter(false);
    setSelectedSquare(null);
  }, [moves.length]);

  const selectPly = useCallback((ply: number) => {
    setCurrentPly(ply);
    setShowingBetter(false);
    setSelectedSquare(null);
  }, []);

  const onSquareClick = useCallback(
    (square: string) => {
      const game = new Chess(fen);
      const colorToMove = game.turn();
      if (selectedSquare && legalTargets.includes(square)) {
        let result;
        try {
          result = game.move({ from: selectedSquare, to: square, promotion: "q" });
        } catch {
          result = null;
        }
        if (result) {
          const nextPly = currentPly + 1;
          const playedUci = `${selectedSquare}${square}${result.promotion ?? ""}`;
          const placeholder: AnnotatedMove = {
            san: result.san,
            ply: nextPly,
            evalCp: 0,
            quality: "good",
            coachNote: "Analyzing this move with Stockfish...",
            pending: true,
          };
          setMoves((prev) => [...prev.slice(0, currentPly), placeholder]);
          setCurrentPly(nextPly);
          setShowingBetter(false);
          setSelectedSquare(null);
          isFreePlay.current = true;
          void analyzePlayedMoveWithStockfish({
            fenBefore: fen,
            playedUci,
            playedSan: result.san,
            ply: nextPly,
            colorToMove,
          }).then((analyzedMove) => {
            setMoves((prev) => {
              const updated = [...prev];
              const idx = nextPly - 1;
              if (updated[idx]?.ply === nextPly) {
                updated[idx] = analyzedMove;
              }
              return updated;
            });
          });
          return;
        }
      }
      const piece = game.get(square as never);
      if (piece && piece.color === game.turn()) {
        setSelectedSquare(square);
      } else {
        setSelectedSquare(null);
      }
    },
    [fen, selectedSquare, legalTargets, currentPly],
  );

  const onPieceDrop = useCallback(
    (sourceSquare: string, targetSquare: string): boolean => {
      const game = new Chess(fen);
      const colorToMove = game.turn();
      let result;
      try {
        result = game.move({ from: sourceSquare, to: targetSquare, promotion: "q" });
      } catch {
        return false;
      }
      if (!result) return false;
      const nextPly = currentPly + 1;
      const playedUci = `${sourceSquare}${targetSquare}${result.promotion ?? ""}`;
      const newMove: AnnotatedMove = {
        san: result.san,
        ply: nextPly,
        evalCp: 0,
        quality: "good",
        coachNote: "Analyzing this move with Stockfish...",
        pending: true,
      };
      const truncated = moves.slice(0, currentPly);
      setMoves([...truncated, newMove]);
      setCurrentPly(nextPly);
      setShowingBetter(false);
      setSelectedSquare(null);
      isFreePlay.current = true;
      void analyzePlayedMoveWithStockfish({
        fenBefore: fen,
        playedUci,
        playedSan: result.san,
        ply: nextPly,
        colorToMove,
      }).then((analyzedMove) => {
        setMoves((prev) => {
          const updated = [...prev];
          const idx = nextPly - 1;
          if (updated[idx]?.ply === nextPly) {
            updated[idx] = analyzedMove;
          }
          return updated;
        });
      });
      return true;
    },
    [fen, currentPly, moves],
  );

  const handleShowBetter = useCallback(() => setShowingBetter(true), []);

  const handleResetSample = useCallback(() => {
    setMoves([]);
    setCurrentPly(0);
    setShowingBetter(false);
    setSelectedSquare(null);
    isFreePlay.current = false;
    setAnalysisStatus("Ready");
    setPgnInput("");
  }, []);

  const handleImportPgn = useCallback(() => {
    setIsPgnDialogOpen(true);
  }, []);

  const handleAnalyzePgn = useCallback(async () => {
    const pgn = pgnInput.trim();
    if (!pgn) {
      alert("Please paste a PGN before running analysis.");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisStatus("Preparing PGN...");
    setShowingBetter(false);
    setSelectedSquare(null);
    setIsPgnDialogOpen(false);

    try {
      const annotatedMoves = await analyzePgnWithStockfish(pgn, ({ current, total }) => {
        setAnalysisStatus(`Analyzing with Stockfish: ${current}/${total} plies`);
      });
      setMoves(annotatedMoves);
      setCurrentPly(0);
      isFreePlay.current = false;
      setAnalysisStatus(`Done: analyzed ${annotatedMoves.length} plies`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to analyze PGN.";
      setAnalysisStatus(`Error: ${message}`);
      alert(`PGN import failed: ${message}`);
    } finally {
      setIsAnalyzing(false);
    }
  }, [pgnInput]);

  return (
    <>
    <div
      className="min-h-screen text-foreground"
      style={{
        background:
          "radial-gradient(1200px 600px at 20% 0%, oklch(0.95 0.04 85) 0%, oklch(0.9 0.045 80) 60%, oklch(0.86 0.05 75) 100%)",
      }}
    >
      <header className="border-b-2 border-double border-[color:var(--walnut)] bg-[color:var(--parchment)]/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-sm border-2 border-[color:var(--gold)] bg-[color:var(--walnut)] text-parchment shadow-md">
              <span className="font-[family-name:var(--font-display)] text-2xl">♞</span>
            </div>
            <div>
              <h1 className="font-[family-name:var(--font-display)] text-xl font-bold leading-tight text-ink">
                Gambit &amp; Coach
              </h1>
              <p className="font-serif text-xs italic text-muted-foreground">
                Correspondence chess analysis · Est. 1886
              </p>
            </div>
          </div>
          <div className="hidden items-center gap-3 sm:flex">
            <span className="rounded-sm border border-[color:var(--gold)]/60 bg-[color:var(--parchment)] px-3 py-1 font-serif text-xs italic text-[color:var(--walnut)] shadow-sm">
              Coach at the board
            </span>
            <span className="font-serif text-xs italic text-muted-foreground">
              Ruy Lopez · Closed
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_440px]">
          <section className="flex flex-col gap-4">
            <div
              className="rounded-md border-2 border-[color:var(--walnut)] p-5 shadow-[var(--shadow-card)]"
              style={{ background: "var(--gradient-board-bg)" }}
            >
              <div className="flex items-stretch gap-4">
                <div className="flex w-10 shrink-0 items-stretch py-2">
                  <EvalBar evalCp={evalCp} />
                </div>

                <div className="relative flex-1">
                  <ResponsiveBoard
                    position={fen}
                    onPieceDrop={onPieceDrop}
                    onSquareClick={onSquareClick}
                    customArrows={customArrows}
                    customSquareStyles={customSquareStyles}
                    stampSquare={stampSquare}
                    stampQuality={activeMove?.pending ? null : (activeMove?.quality ?? null)}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-md border border-border bg-card p-3 shadow-[var(--shadow-card)]">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={handleImportPgn} className="gap-1.5">
                  <ClipboardPaste className="h-4 w-4" />
                  {isAnalyzing ? "Analyzing..." : "Paste PGN"}
                </Button>
                <Button variant="ghost" size="sm" onClick={handleResetSample} className="gap-1.5">
                  <RotateCcw className="h-4 w-4" />
                  Reset
                </Button>
                <div className="mx-1 hidden h-8 w-px bg-border sm:block" />
                <div className="flex items-center gap-1 rounded-sm border border-border bg-background/50 p-1">
                  <Button variant="ghost" size="sm" onClick={goStart} aria-label="Start" className="h-8 w-8 p-0">
                    <ChevronFirst className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={goPrev} aria-label="Previous" className="h-8 w-8 p-0">
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="px-2 font-serif text-xs italic text-muted-foreground">
                    {currentPly}/{moves.length}
                  </span>
                  <Button variant="ghost" size="sm" onClick={goNext} aria-label="Next" className="h-8 w-8 p-0">
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={goEnd} aria-label="End" className="h-8 w-8 p-0">
                    <ChevronLast className="h-4 w-4" />
                  </Button>
                </div>
                {activeMove && !activeMove.pending && (
                  <div className="ml-auto flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{activeMove.san}</span>
                    <MoveQualityBadge quality={activeMove.quality} size="sm" />
                  </div>
                )}
              </div>
              <div className="mt-2 font-serif text-xs italic text-muted-foreground">{analysisStatus}</div>
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-card/60 px-4 py-3 font-serif text-xs italic text-muted-foreground">
              <span className="font-bold not-italic text-foreground">Tip</span>
              <span>·</span>
              <span>
                Tap a piece to see its legal squares, or drag to play a move. The coach
                will respond immediately.
              </span>
            </div>
          </section>

          <aside className="flex flex-col gap-4">
            <Tabs defaultValue="report" className="w-full">
              <TabsList className="grid w-full grid-cols-2 rounded-sm border-2 border-[color:var(--walnut)] bg-[color:var(--parchment)]/60 p-1">
                <TabsTrigger
                  value="report"
                  className="gap-2 rounded-sm font-[family-name:var(--font-display)] text-sm font-bold uppercase tracking-widest data-[state=active]:bg-[color:var(--walnut)] data-[state=active]:text-parchment data-[state=active]:shadow"
                >
                  <ScrollText className="h-4 w-4" />
                  Report
                </TabsTrigger>
                <TabsTrigger
                  value="analysis"
                  className="gap-2 rounded-sm font-[family-name:var(--font-display)] text-sm font-bold uppercase tracking-widest data-[state=active]:bg-[color:var(--walnut)] data-[state=active]:text-parchment data-[state=active]:shadow"
                >
                  <BarChart3 className="h-4 w-4" />
                  Analysis
                </TabsTrigger>
              </TabsList>

              <TabsContent value="report" className="mt-3">
                <div className="rounded-md border-2 border-[color:var(--walnut)] bg-card p-4 shadow-[var(--shadow-card)]">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-[family-name:var(--font-display)] text-base font-bold uppercase tracking-[0.2em] text-ink">
                      Game Record
                    </h2>
                    <span className="font-serif text-[10px] italic text-muted-foreground">
                      {moves.length} plies
                    </span>
                  </div>
                  <PgnHistory moves={moves} currentPly={currentPly} onSelectPly={selectPly} />
                  <ReportSummary moves={moves.filter((m) => !m.pending)} />
                </div>
              </TabsContent>

              <TabsContent value="analysis" className="mt-3">
                <div className="rounded-md border-2 border-[color:var(--walnut)] bg-card p-4 shadow-[var(--shadow-card)]">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-[family-name:var(--font-display)] text-base font-bold uppercase tracking-[0.2em] text-ink">
                      Move Ledger
                    </h2>
                    <span className="font-serif text-[10px] italic text-muted-foreground">
                      {moves.length} plies
                    </span>
                  </div>
                  <PgnHistory moves={moves} currentPly={currentPly} onSelectPly={selectPly} />
                  <AnalysisSummary move={activeMove} />
                </div>
              </TabsContent>
            </Tabs>

            <CoachPanel
              move={activeMove}
              showingBetter={showingBetter}
              onShowBetter={handleShowBetter}
              onReset={() => setShowingBetter(false)}
              isAnalyzing={isAnalyzing}
            />
          </aside>
        </div>
      </main>
    </div>
    <Dialog open={isPgnDialogOpen} onOpenChange={setIsPgnDialogOpen}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Paste PGN</DialogTitle>
          <DialogDescription>
            Paste the full PGN text, then run Stockfish analysis move by move.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          rows={14}
          value={pgnInput}
          onChange={(event) => setPgnInput(event.target.value)}
          placeholder='Example: 1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ...'
          className="font-mono text-xs"
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => setIsPgnDialogOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleAnalyzePgn} disabled={isAnalyzing || !pgnInput.trim()}>
            Analyze PGN
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}

function ReportSummary({ moves }: { moves: AnnotatedMove[] }) {
  // Tally per side. Even index (0,2,4…) = White's move, odd = Black's move.
  const tally = moves.reduce<Record<string, { white: number; black: number }>>(
    (acc, m, i) => {
      const side = i % 2 === 0 ? "white" : "black";
      const slot = (acc[m.quality] ||= { white: 0, black: 0 });
      slot[side] += 1;
      return acc;
    },
    {},
  );

  const get = (q: MoveQuality) => tally[q] ?? { white: 0, black: 0 };

  const rows: Array<{ label: string; quality: MoveQuality }> = [
    { label: "Brilliant",  quality: "brilliant"  },
    { label: "Great",      quality: "great"      },
    { label: "Best",       quality: "best"       },
    { label: "Excellent",  quality: "excellent"  },
    { label: "Good",       quality: "good"       },
    { label: "Book",       quality: "book"       },
    { label: "Inaccuracy", quality: "inaccuracy" },
    { label: "Mistake",    quality: "mistake"    },
    { label: "Blunder",    quality: "blunder"    },
  ];

  const totals = rows.reduce(
    (acc, r) => {
      const t = get(r.quality);
      acc.white += t.white;
      acc.black += t.black;
      return acc;
    },
    { white: 0, black: 0 },
  );

  return (
    <div className="mt-4 border-t border-dashed border-border pt-3">
      <h3 className="mb-2 font-[family-name:var(--font-display)] text-xs font-bold uppercase tracking-widest text-muted-foreground">
        Tally of Moves
      </h3>

      {/* Header */}
      <div className="grid grid-cols-[1fr_3rem_3rem] items-center gap-2 border-b border-border pb-1 font-[family-name:var(--font-display)] text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        <span>Quality</span>
        <span className="text-center">White</span>
        <span className="text-center">Black</span>
      </div>

      <div className="font-serif text-xs">
        {rows.map(({ label, quality }) => {
          const t = get(quality);
          return (
            <div
              key={label}
              className="grid grid-cols-[1fr_3rem_3rem] items-center gap-2 border-b border-dotted border-border/60 py-1"
            >
              <span className="flex items-center gap-2">
                <MoveQualityStamp quality={quality} size="sm" />
                <span className="italic text-muted-foreground">{label}</span>
              </span>
              <span
                className={cn(
                  "text-center font-bold tabular-nums",
                  t.white === 0 ? "text-muted-foreground/40" : "text-foreground",
                )}
              >
                {t.white}
              </span>
              <span
                className={cn(
                  "text-center font-bold tabular-nums",
                  t.black === 0 ? "text-muted-foreground/40" : "text-foreground",
                )}
              >
                {t.black}
              </span>
            </div>
          );
        })}

        {/* Totals row */}
        <div className="mt-1 grid grid-cols-[1fr_3rem_3rem] items-center gap-2 border-t-2 border-double border-border pt-1.5 font-[family-name:var(--font-display)] text-[11px] font-bold uppercase tracking-widest text-ink">
          <span>Total</span>
          <span className="text-center tabular-nums">{totals.white}</span>
          <span className="text-center tabular-nums">{totals.black}</span>
        </div>
      </div>
    </div>
  );
}

function AnalysisSummary({ move }: { move?: AnnotatedMove }) {
  if (!move) {
    return (
      <p className="mt-4 border-t border-dashed border-border pt-3 font-serif text-xs italic text-muted-foreground">
        Select a move to view its engine reading.
      </p>
    );
  }
  if (move.pending) {
    return (
      <p className="mt-4 border-t border-dashed border-border pt-3 font-serif text-xs italic text-muted-foreground">
        Stockfish is analyzing this move...
      </p>
    );
  }
  const cp = (move.evalCp / 100).toFixed(2);
  const sign = move.evalCp >= 0 ? "+" : "";
  return (
    <div className="mt-4 space-y-1 border-t border-dashed border-border pt-3 font-serif text-xs">
      <Row label="Move" value={move.san} mono />
      <Row label="Ply" value={String(move.ply)} mono />
      <Row label="Evaluation" value={`${sign}${cp}`} mono />
      <Row label="Quality" value={move.quality} />
      {move.better && <Row label="Engine prefers" value={move.better.san} mono />}
    </div>
  );
}

function Row({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between border-b border-dotted border-border/60 py-0.5">
      <span className="italic text-muted-foreground">{label}</span>
      <span className={`font-bold text-foreground ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}
