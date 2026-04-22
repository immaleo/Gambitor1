import { Chess } from "chess.js";
import type {
  AnnotatedMove,
  BetterMove,
  MoveQuality,
  TheoryLabel,
} from "./sample-game";
import { EVALUATION_DICTIONARY } from "./evaluation-dictionary";

const MATE_SCORE_CP = 100000;

export interface AnalyzeProgress {
  current: number;
  total: number;
}

export interface MoveEvaluationJson {
  move: string;
  theory_label: TheoryLabel;
  quality_label: MoveQuality;
  cpl: number;
  best_move: string;
  eval_best: number;
  eval_played: number;
  explanation: string;
}

interface SearchResult {
  scoreCp: number; // score from side to move
  mate: number | null;
  pvUci: string[];
  bestUci?: string;
  multiPv: Array<{
    multipv: number;
    scoreCp: number;
    mate: number | null;
    pvUci: string[];
  }>;
}

class StockfishEngine {
  private worker: Worker | null = null;

  private async ensureWorker() {
    if (this.worker) return;
    this.worker = new Worker(new URL("stockfish/bin/stockfish-18-asm.js", import.meta.url));
    await this.send(["uci"], /^uciok$/);
    await this.send(["isready"], /^readyok$/);
  }

  async search(fen: string, depth: number, multiPv: number, searchMoves?: string[]): Promise<SearchResult> {
    await this.ensureWorker();
    if (!this.worker) throw new Error("Stockfish worker not available.");

    const searchSuffix = searchMoves?.length ? ` searchmoves ${searchMoves.join(" ")}` : "";
    const lines = await this.send(
      [
        "ucinewgame",
        "isready",
        `setoption name MultiPV value ${Math.max(1, multiPv)}`,
        `position fen ${fen}`,
        `go depth ${depth}${searchSuffix}`,
      ],
      /^bestmove /,
    );
    const best = extractBestInfo(lines);
    return best;
  }

  private async send(commands: string[], donePattern: RegExp): Promise<string[]> {
    if (!this.worker) throw new Error("Stockfish worker has not been created.");
    const worker = this.worker;
    const lines: string[] = [];

    return new Promise((resolve) => {
      const onMessage = (event: MessageEvent<string>) => {
        const line = typeof event.data === "string" ? event.data.trim() : "";
        if (!line) return;
        lines.push(line);
        if (donePattern.test(line)) {
          worker.removeEventListener("message", onMessage);
          resolve(lines);
        }
      };

      worker.addEventListener("message", onMessage);
      commands.forEach((command) => worker.postMessage(command));
    });
  }

  stop() {
    if (!this.worker) return;
    try {
      this.worker.postMessage("quit");
    } catch {
      // ignore
    }
    this.worker.terminate();
    this.worker = null;
  }
}

function extractBestInfo(lines: string[]): SearchResult {
  let scoreCp = 0;
  let mate: number | null = null;
  let pvUci: string[] = [];
  let bestUci: string | undefined;
  const byMultipv = new Map<
    number,
    { multipv: number; scoreCp: number; mate: number | null; pvUci: string[] }
  >();

  for (const line of lines) {
    if (line.startsWith("info ") && line.includes(" score ")) {
      const multipv = Number(line.match(/multipv (\d+)/)?.[1] ?? "1");
      const scoreMatch = line.match(/score (cp|mate) (-?\d+)/);
      let parsedScore = 0;
      let parsedMate: number | null = null;
      if (scoreMatch) {
        const type = scoreMatch[1];
        const raw = Number(scoreMatch[2]);
        parsedScore = type === "mate" ? Math.sign(raw || 1) * MATE_SCORE_CP : raw;
        parsedMate = type === "mate" ? raw : null;
        if (multipv === 1) {
          scoreCp = parsedScore;
          mate = parsedMate;
        }
      }
      const pvMatch = line.match(/\spv\s(.+)$/);
      if (pvMatch) {
        const parsedPv = pvMatch[1].trim().split(/\s+/).filter(Boolean);
        if (multipv === 1) pvUci = parsedPv;
        byMultipv.set(multipv, {
          multipv,
          scoreCp: parsedScore,
          mate: parsedMate,
          pvUci: parsedPv,
        });
      }
    }
    if (line.startsWith("bestmove ")) {
      bestUci = line.split(/\s+/)[1];
    }
  }

  return {
    scoreCp,
    mate,
    pvUci,
    bestUci,
    multiPv: [...byMultipv.values()].sort((a, b) => a.multipv - b.multipv),
  };
}

function normalizeWhiteEval(scoreCpFromSideToMove: number, turn: "w" | "b"): number {
  return turn === "w" ? scoreCpFromSideToMove : -scoreCpFromSideToMove;
}

type TheoryStatus = {
  label: TheoryLabel;
  knownMoves: Array<{ uci: string; count: number }>;
};

const OPENING_LINES: Array<{ weight: number; moves: string[] }> = [
  { weight: 45, moves: ["e2e4", "e7e5", "g1f3", "b8c6", "f1b5"] }, // Ruy
  { weight: 35, moves: ["e2e4", "c7c5", "g1f3", "d7d6", "d2d4"] }, // Sicilian
  { weight: 30, moves: ["d2d4", "d7d5", "c2c4", "e7e6", "b1c3"] }, // QGD
  { weight: 28, moves: ["d2d4", "g8f6", "c2c4", "g7g6", "b1c3"] }, // KID/Grunfeld setup
  { weight: 22, moves: ["c2c4", "e7e5", "b1c3", "g8f6", "g2g3"] }, // English
  { weight: 20, moves: ["e2e4", "e7e6", "d2d4", "d7d5", "b1c3"] }, // French
  { weight: 18, moves: ["e2e4", "c7c6", "d2d4", "d7d5", "b1c3"] }, // Caro-Kann
];

const OPENING_BOOK = buildOpeningBook(OPENING_LINES);

function buildOpeningBook(lines: Array<{ weight: number; moves: string[] }>) {
  const map = new Map<string, Map<string, number>>();
  for (const line of lines) {
    const board = new Chess();
    for (const uci of line.moves) {
      const fen = board.fen();
      const bucket = map.get(fen) ?? new Map<string, number>();
      bucket.set(uci, (bucket.get(uci) ?? 0) + line.weight);
      map.set(fen, bucket);
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length > 4 ? uci[4] : undefined;
      try {
        board.move({ from, to, promotion: promotion as "q" | "r" | "b" | "n" | undefined });
      } catch {
        break;
      }
    }
  }
  return map;
}

function detectTheoryStatus(board: Chess, fen: string, playedUci: string): TheoryStatus {
  const ply = board.history().length + 1;
  const pieceCount = board.board().flat().filter(Boolean).length;
  const inOpeningPhase = ply <= 30 && pieceCount >= 20;
  if (!inOpeningPhase) return { label: "out_of_book", knownMoves: [] };

  const known = OPENING_BOOK.get(fen);
  if (!known) return { label: "out_of_book", knownMoves: [] };

  const knownMoves = [...known.entries()]
    .map(([uci, count]) => ({ uci, count }))
    .sort((a, b) => b.count - a.count);

  const played = knownMoves.find((m) => m.uci === playedUci);
  if (!played) return { label: "novelty", knownMoves };

  const rank = knownMoves.findIndex((m) => m.uci === playedUci);
  if (rank <= 1) return { label: "main_line", knownMoves };
  if (rank <= 3) return { label: "side_line", knownMoves };
  return { label: "book", knownMoves };
}

function classifyQuality(params: {
  cpl: number;
  bestMate: number | null;
  playedMate: number | null;
  legalMoves: number;
  bestScoreFromPlayer: number;
  playedScoreFromPlayer: number;
  isSacrifice: boolean;
  isCapture: boolean;
  multipvGap: number;
  theoryLabel: TheoryLabel;
}): MoveQuality {
  const {
    cpl,
    bestMate,
    playedMate,
    legalMoves,
    bestScoreFromPlayer,
    playedScoreFromPlayer,
    isSacrifice,
    isCapture,
    multipvGap,
    theoryLabel,
  } = params;

  if (theoryLabel === "book" || theoryLabel === "main_line" || theoryLabel === "side_line") {
    if (cpl <= 10) return "best";
    if (cpl <= 25) return "excellent";
  }
  if (legalMoves <= 1) return "best";
  if (bestMate !== null && bestMate > 0 && bestMate <= 3) {
    if (!(playedMate !== null && playedMate > 0 && playedMate <= 3)) return "blunder";
  }
  if (cpl <= 10) {
    const brilliantCandidate =
      isSacrifice && cpl <= 8 && playedScoreFromPlayer >= bestScoreFromPlayer - 10 && multipvGap >= 120;
    if (brilliantCandidate) return "brilliant";
    if (playedScoreFromPlayer < -200) return "great";
    if (isCapture && playedScoreFromPlayer > -100 && playedScoreFromPlayer < 100) return "great";
    return "best";
  }
  if (bestScoreFromPlayer >= 300 && cpl >= 200) return "miss";

  // Relative-loss softening when already much worse.
  const adjustedCpl = bestScoreFromPlayer <= -300 ? Math.floor(cpl * 0.6) : cpl;
  if (adjustedCpl <= 25) return "excellent";
  if (adjustedCpl <= 75) return "good";
  if (adjustedCpl <= 150) return "inaccuracy";
  if (adjustedCpl <= 300) return "mistake";
  return "blunder";
}

function buildExplanation(params: {
  move: string;
  qualityLabel: MoveQuality;
  bestMove: string;
  bestLine: string;
  playedLine: string;
  evalBest: number;
  evalPlayed: number;
  cpl: number;
}): string {
  const { move, qualityLabel, bestMove, bestLine, playedLine, evalBest, evalPlayed, cpl } = params;
  const qualityText = EVALUATION_DICTIONARY[qualityLabel].descriptionContext;
  const isGood = ["best", "excellent", "good", "great", "book", "main_line", "side_line"].includes(
    qualityLabel,
  );
  const fmt = (cp: number) => (cp >= 0 ? `+${(cp / 100).toFixed(2)}` : (cp / 100).toFixed(2));

  if (qualityLabel === "brilliant") {
    return [
      `Move: ${move}`,
      "Label: Brilliant",
      "",
      "Why this move is brilliant:",
      "This is a high-quality sacrifice or forcing move that improves the position despite appearing risky.",
      "",
      "What makes it special:",
      `${qualityText} The move keeps evaluation at ${fmt(evalPlayed)} while preserving tactical pressure.`,
      "",
      "Best continuation:",
      bestLine || playedLine || "No principal variation available.",
      "",
      "Engine verdict:",
      "No clearly better move was found.",
    ].join("\n");
  }

  if (isGood) {
    return [
      `Move: ${move}`,
      `Label: ${EVALUATION_DICTIONARY[qualityLabel].label}`,
      "",
      "Why this move is good:",
      `${qualityText} The resulting evaluation is ${fmt(evalPlayed)} with only ${cpl} cp loss.`,
      "",
      "What Stockfish preferred:",
      bestMove || "No best move available.",
      "",
      "Why it is strong:",
      `The move stays close to engine accuracy and keeps practical resources alive. Best line: ${playedLine || bestLine || "N/A"}`,
      "",
      "Engine insight:",
      `Engine best eval ${fmt(evalBest)} vs played eval ${fmt(evalPlayed)}.`,
    ].join("\n");
  }

  return [
    `Move: ${move}`,
    `Label: ${EVALUATION_DICTIONARY[qualityLabel].label}`,
    "",
    "Why this move is not good:",
    `${qualityText} The move drops around ${cpl} cp and concedes initiative.`,
    "",
    "What Stockfish preferred:",
    bestMove || "No best move available.",
    "",
    "Why it is better:",
    `Best line ${bestLine || "N/A"} keeps evaluation near ${fmt(evalBest)}, while the played line ${playedLine || "N/A"} falls to ${fmt(evalPlayed)}.`,
    "",
    "Engine insight:",
    "The tactical consequences appear in the immediate principal variation and worsen your medium-term position.",
  ].join("\n");
}

function uciToSanLine(fen: string, pv: string[], maxPlies = 6): string {
  if (!pv.length) return "";
  const board = new Chess(fen);
  const san: string[] = [];
  for (const uci of pv.slice(0, maxPlies)) {
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    try {
      const move = board.move({ from, to, promotion: promotion as "q" | "r" | "b" | "n" | undefined });
      if (!move) break;
      san.push(move.san);
    } catch {
      break;
    }
  }
  return san.join(" ");
}

function explainMove(params: {
  san: string;
  quality: MoveQuality;
  lossCp: number;
  playedLine: string;
  bestLine: string;
  playedEval: number;
  bestEval: number;
}): { coachNote: string; betterWhy: string } {
  const { san, quality, lossCp, playedLine, bestLine, playedEval, bestEval } = params;
  const context = EVALUATION_DICTIONARY[quality].descriptionContext;
  const swing = Math.abs(lossCp / 100).toFixed(2);
  const played = (playedEval / 100).toFixed(2);
  const best = (bestEval / 100).toFixed(2);

  if (quality === "best" || quality === "excellent" || quality === "great" || quality === "book") {
    return {
      coachNote: `${context} ${san} giữ được nhịp độ tốt. Engine chỉ ra sau chuỗi ${playedLine || "tiếp diễn tự nhiên"}, thế trận vẫn ổn định (${played}) và gần như không nhượng bộ tương lai.`,
      betterWhy: `Nước hiện tại đã sát tối ưu. Chênh lệch với đường mạnh nhất chỉ khoảng ${swing} tốt, nên kế hoạch trung hạn vẫn giữ đúng nhịp.`,
    };
  }

  return {
    coachNote: `${context} ${san} làm giảm chất lượng vị trí khoảng ${swing} tốt. Theo engine, nếu tiếp diễn ${playedLine || "theo đường hiện tại"}, đánh giá đi về ${played}; trong khi hướng mạnh hơn ${bestLine || "theo đường đề xuất"} giữ mức ${best}.`,
    betterWhy: `Điểm khác biệt nằm ở chuỗi nước tương lai: đường engine đề xuất ${bestLine || "ổn định hơn"} tránh điểm yếu dài hạn và giữ thế chủ động, còn đường đã chơi ${playedLine || "kém chính xác hơn"} để đối thủ có nhịp phản công rõ ràng.`,
  };
}

function parsePgnMoves(pgn: string) {
  const game = new Chess();
  game.loadPgn(pgn);
  return game.history({ verbose: true }) as Array<{
    color: "w" | "b";
    from: string;
    to: string;
    san: string;
    promotion?: string;
  }>;
}

function moveToUci(move: { from: string; to: string; promotion?: string }) {
  return `${move.from}${move.to}${move.promotion ?? ""}`;
}

export async function analyzePgnWithStockfish(
  pgn: string,
  onProgress?: (progress: AnalyzeProgress) => void,
): Promise<AnnotatedMove[]> {
  const plies = parsePgnMoves(pgn);
  if (!plies.length) throw new Error("PGN does not contain playable moves.");

  const engine = new StockfishEngine();
  const board = new Chess();
  const analyzed: AnnotatedMove[] = [];

  try {
    for (let i = 0; i < plies.length; i++) {
      const move = plies[i];
      const fenBefore = board.fen();
      const playedUci = moveToUci(move);
      const theory = detectTheoryStatus(board, fenBefore, playedUci);
      const legalMovesCount = board.moves().length;

      const depth = plies.length > 80 ? 9 : 10;
      const best = await engine.search(fenBefore, depth, 3);
      const played = await engine.search(fenBefore, depth, 1, [playedUci]);

      const bestWhiteEval = normalizeWhiteEval(best.scoreCp, move.color);
      const playedWhiteEval = normalizeWhiteEval(played.scoreCp, move.color);
      const cpl =
        move.color === "w"
          ? Math.max(0, bestWhiteEval - playedWhiteEval)
          : Math.max(0, playedWhiteEval - bestWhiteEval);
      const playerBestCp = move.color === "w" ? bestWhiteEval : -bestWhiteEval;
      const playerPlayedCp = move.color === "w" ? playedWhiteEval : -playedWhiteEval;
      const secondPv = best.multiPv.find((m) => m.multipv === 2);
      const secondPvScore = secondPv
        ? move.color === "w"
          ? normalizeWhiteEval(secondPv.scoreCp, move.color)
          : -normalizeWhiteEval(secondPv.scoreCp, move.color)
        : playerBestCp;
      const multipvGap = Math.max(0, Math.round(playerBestCp - secondPvScore));
      const quality = classifyQuality({
        cpl: Math.round(cpl),
        bestMate: best.mate,
        playedMate: played.mate,
        legalMoves: legalMovesCount,
        bestScoreFromPlayer: Math.round(playerBestCp),
        playedScoreFromPlayer: Math.round(playerPlayedCp),
        isSacrifice: isMaterialSacrifice(board, playedUci, move.color),
        isCapture: move.san.includes("x"),
        multipvGap,
        theoryLabel: theory.label,
      });

      const bestLineSan = uciToSanLine(fenBefore, best.pvUci);
      const playedLineSan = uciToSanLine(fenBefore, played.pvUci);
      const explanation = buildExplanation({
        move: move.san,
        qualityLabel: quality,
        bestMove: best.bestUci ?? "",
        bestLine: bestLineSan,
        playedLine: playedLineSan,
        evalBest: Math.round(playerBestCp),
        evalPlayed: Math.round(playerPlayedCp),
        cpl: Math.round(cpl),
      });

      let better: BetterMove | undefined;
      const shouldSuggestBetter = quality !== "best" && quality !== "brilliant";
      if (shouldSuggestBetter && best.bestUci && best.bestUci !== playedUci) {
        const from = best.bestUci.slice(0, 2);
        const to = best.bestUci.slice(2, 4);
        const promotion = best.bestUci.length > 4 ? best.bestUci[4] : undefined;
        const tmp = new Chess(fenBefore);
        const bestMove = tmp.move({
          from,
          to,
          promotion: promotion as "q" | "r" | "b" | "n" | undefined,
        });
        if (bestMove) {
          better = {
            san: bestMove.san,
            from,
            to,
            why: `Stockfish prefers ${bestMove.san} because it keeps a better continuation: ${bestLineSan || "N/A"}.`,
            pv: bestLineSan,
          };
        }
      }

      analyzed.push({
        san: move.san,
        ply: i + 1,
        evalCp: Math.round(playedWhiteEval),
        quality,
        coachNote: explanation,
        evalLossCp: Math.round(cpl),
        futureLine: playedLineSan,
        better,
        theoryLabel: theory.label,
        bestMove: best.bestUci,
        evalBest: Math.round(playerBestCp),
        evalPlayed: Math.round(playerPlayedCp),
        explanation,
      });

      board.move({
        from: move.from,
        to: move.to,
        promotion: move.promotion as "q" | "r" | "b" | "n" | undefined,
      });
      onProgress?.({ current: i + 1, total: plies.length });
    }
  } finally {
    engine.stop();
  }

  return analyzed;
}

export async function analyzePlayedMoveWithStockfish(params: {
  fenBefore: string;
  playedUci: string;
  playedSan: string;
  ply: number;
  colorToMove: "w" | "b";
}): Promise<AnnotatedMove> {
  const { fenBefore, playedUci, playedSan, ply, colorToMove } = params;
  const engine = new StockfishEngine();
  try {
    const best = await engine.search(fenBefore, 10, 3);
    const played = await engine.search(fenBefore, 10, 1, [playedUci]);
    const boardBefore = new Chess(fenBefore);
    const theory = detectTheoryStatus(boardBefore, fenBefore, playedUci);
    const bestWhiteEval = normalizeWhiteEval(best.scoreCp, colorToMove);
    const playedWhiteEval = normalizeWhiteEval(played.scoreCp, colorToMove);
    const cpl =
      colorToMove === "w"
        ? Math.max(0, bestWhiteEval - playedWhiteEval)
        : Math.max(0, playedWhiteEval - bestWhiteEval);
    const playerBestCp = colorToMove === "w" ? bestWhiteEval : -bestWhiteEval;
    const playerPlayedCp = colorToMove === "w" ? playedWhiteEval : -playedWhiteEval;
    const secondPv = best.multiPv.find((m) => m.multipv === 2);
    const secondPvScore = secondPv
      ? colorToMove === "w"
        ? normalizeWhiteEval(secondPv.scoreCp, colorToMove)
        : -normalizeWhiteEval(secondPv.scoreCp, colorToMove)
      : playerBestCp;
    const multipvGap = Math.max(0, Math.round(playerBestCp - secondPvScore));
    const quality = classifyQuality({
      cpl: Math.round(cpl),
      bestMate: best.mate,
      playedMate: played.mate,
      legalMoves: boardBefore.moves().length,
      bestScoreFromPlayer: Math.round(playerBestCp),
      playedScoreFromPlayer: Math.round(playerPlayedCp),
      isSacrifice: isMaterialSacrifice(boardBefore, playedUci, colorToMove),
      isCapture: playedSan.includes("x"),
      multipvGap,
      theoryLabel: theory.label,
    });

    const bestLineSan = uciToSanLine(fenBefore, best.pvUci);
    const playedLineSan = uciToSanLine(fenBefore, played.pvUci);
    const explanation = buildExplanation({
      move: playedSan,
      qualityLabel: quality,
      bestMove: best.bestUci ?? "",
      bestLine: bestLineSan,
      playedLine: playedLineSan,
      evalBest: Math.round(playerBestCp),
      evalPlayed: Math.round(playerPlayedCp),
      cpl: Math.round(cpl),
    });

    let better: BetterMove | undefined;
    const shouldSuggestBetter = quality !== "best" && quality !== "brilliant";
    if (shouldSuggestBetter && best.bestUci && best.bestUci !== playedUci) {
      const from = best.bestUci.slice(0, 2);
      const to = best.bestUci.slice(2, 4);
      const promotion = best.bestUci.length > 4 ? best.bestUci[4] : undefined;
      const tmp = new Chess(fenBefore);
      const bestMove = tmp.move({
        from,
        to,
        promotion: promotion as "q" | "r" | "b" | "n" | undefined,
      });
      if (bestMove) {
        better = {
          san: bestMove.san,
          from,
          to,
          why: `Stockfish prefers ${bestMove.san} because it keeps a better continuation: ${bestLineSan || "N/A"}.`,
          pv: bestLineSan,
        };
      }
    }

    return {
      san: playedSan,
      ply,
      evalCp: Math.round(playedWhiteEval),
      quality,
      coachNote: explanation,
      evalLossCp: Math.round(cpl),
      futureLine: playedLineSan,
      better,
      theoryLabel: theory.label,
      bestMove: best.bestUci,
      evalBest: Math.round(playerBestCp),
      evalPlayed: Math.round(playerPlayedCp),
      explanation,
    };
  } finally {
    engine.stop();
  }
}

export function toMoveEvaluationJson(move: AnnotatedMove): MoveEvaluationJson {
  return {
    move: move.san,
    theory_label: move.theoryLabel ?? "out_of_book",
    quality_label: move.quality,
    cpl: move.evalLossCp ?? 0,
    best_move: move.bestMove ?? "",
    eval_best: move.evalBest ?? 0,
    eval_played: move.evalPlayed ?? 0,
    explanation: move.explanation ?? move.coachNote,
  };
}

function scoreMaterial(board: Chess, color: "w" | "b") {
  const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  let total = 0;
  const state = board.board();
  for (const row of state) {
    for (const piece of row) {
      if (piece && piece.color === color) total += values[piece.type];
    }
  }
  return total;
}

function isMaterialSacrifice(board: Chess, playedUci: string, color: "w" | "b") {
  const before = scoreMaterial(board, color);
  const clone = new Chess(board.fen());
  const from = playedUci.slice(0, 2);
  const to = playedUci.slice(2, 4);
  const promotion = playedUci.length > 4 ? playedUci[4] : undefined;
  try {
    clone.move({ from, to, promotion: promotion as "q" | "r" | "b" | "n" | undefined });
  } catch {
    return false;
  }
  const after = scoreMaterial(clone, color);
  return after < before;
}
