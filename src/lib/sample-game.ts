// Sample annotated game data for the coaching dashboard demo
export type MoveQuality =
  | "brilliant"
  | "great"
  | "best"
  | "excellent"
  | "good"
  | "book"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "miss";

export type TheoryLabel = "main_line" | "side_line" | "book" | "novelty" | "out_of_book";

export interface BetterMove {
  san: string;
  // From / to squares for arrow drawing on react-chessboard
  from: string;
  to: string;
  why: string;
  pv?: string;
}

export interface AnnotatedMove {
  san: string;
  ply: number;
  evalCp: number; // centipawns from white's perspective
  quality: MoveQuality;
  coachNote: string;
  evalLossCp?: number;
  futureLine?: string;
  better?: BetterMove;
  pending?: boolean;
  theoryLabel?: TheoryLabel;
  bestMove?: string;
  evalBest?: number;
  evalPlayed?: number;
  explanation?: string;
}

export const SAMPLE_PGN = `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Na5 10. Bc2 c5 11. d4 Qc7 12. Nbd2 Nc6`;

export const SAMPLE_ANNOTATIONS: AnnotatedMove[] = [
  {
    san: "e4", ply: 1, evalCp: 30, quality: "book",
    coachNote: "King's pawn opening — claims the center and frees the bishop and queen.",
  },
  {
    san: "e5", ply: 2, evalCp: 25, quality: "book",
    coachNote: "Black mirrors centrally — the classical reply that fights for the center directly.",
  },
  {
    san: "Nf3", ply: 3, evalCp: 28, quality: "best",
    coachNote: "Develops a knight and attacks the e5 pawn — textbook development.",
  },
  {
    san: "Nc6", ply: 4, evalCp: 22, quality: "best",
    coachNote: "Defends e5 and develops — the most principled reply.",
  },
  {
    san: "Bb5", ply: 5, evalCp: 30, quality: "brilliant",
    coachNote: "The Ruy Lopez! A long-term positional pin pressuring the c6 knight and the e5 pawn indirectly.",
  },
  {
    san: "a6", ply: 6, evalCp: 25, quality: "book",
    coachNote: "Morphy Defense — questions the bishop, gaining a tempo or driving it back.",
  },
  {
    san: "Ba4", ply: 7, evalCp: 28, quality: "great",
    coachNote: "Maintains the pin — capturing on c6 would release central tension prematurely.",
  },
  {
    san: "Nf6", ply: 8, evalCp: 22, quality: "best",
    coachNote: "Attacks e4 and continues development. The Berlin or Closed Lopez awaits.",
  },
  {
    san: "O-O", ply: 9, evalCp: 25, quality: "best",
    coachNote: "King safety first — castling kingside is the standard route in the Ruy Lopez.",
  },
  {
    san: "Be7", ply: 10, evalCp: 5, quality: "inaccuracy",
    coachNote: "A bit passive. Bc5 would have been more active, eyeing f2 and contesting the long diagonal.",
    better: { san: "Bc5", from: "f8", to: "c5", why: "Bc5 develops with tempo, eyes f2, and stays active rather than blocking the e-file." },
  },
  {
    san: "Re1", ply: 11, evalCp: 30, quality: "best",
    coachNote: "Reinforces the e4 pawn so the bishop can retreat to b3 without dropping material.",
  },
  {
    san: "b5", ply: 12, evalCp: 28, quality: "book",
    coachNote: "Kicks the bishop and prepares ...d6 with a queenside foothold.",
  },
  {
    san: "Bb3", ply: 13, evalCp: 30, quality: "best",
    coachNote: "The bishop relocates but still eyes the f7 weakness on the long diagonal.",
  },
  {
    san: "d6", ply: 14, evalCp: 25, quality: "good",
    coachNote: "Supports e5 and frees the c8 bishop — slightly slow versus 13...O-O first.",
  },
  {
    san: "c3", ply: 15, evalCp: 28, quality: "best",
    coachNote: "Prepares d4 — the central break that defines the Closed Ruy Lopez.",
  },
  {
    san: "O-O", ply: 16, evalCp: 30, quality: "best",
    coachNote: "Black completes development. The position is balanced with both sides ready to maneuver.",
  },
  {
    san: "h3", ply: 17, evalCp: 32, quality: "excellent",
    coachNote: "Luft for the king and prevents ...Bg4 pinning the f3 knight before d4.",
  },
  {
    san: "Na5", ply: 18, evalCp: 28, quality: "good",
    coachNote: "The Chigorin maneuver — the knight heads to c4 or supports c5 to challenge the center.",
  },
  {
    san: "Bc2", ply: 19, evalCp: 30, quality: "best",
    coachNote: "The bishop sidesteps to its ideal square eyeing the kingside via the b1-h7 diagonal.",
  },
  {
    san: "c5", ply: 20, evalCp: 35, quality: "good",
    coachNote: "Stakes a claim on the center. White must now decide between d4 and a slower setup.",
  },
  {
    san: "d4", ply: 21, evalCp: 38, quality: "best",
    coachNote: "The thematic central break — White challenges Black's pawn chain head-on.",
  },
  {
    san: "Qc7", ply: 22, evalCp: 32, quality: "good",
    coachNote: "Defends e5 indirectly and prepares to recapture or maneuver on the c-file.",
  },
  {
    san: "Nbd2", ply: 23, evalCp: 35, quality: "best",
    coachNote: "The knight reroutes via f1 to g3 — a classic Lopez maneuver targeting f5 and h5.",
  },
  {
    san: "Nc6", ply: 24, evalCp: -120, quality: "blunder",
    coachNote: "This drops a tempo and walks into d5! The knight gets kicked and Black's structure collapses on the queenside.",
    better: { san: "cxd4", from: "c5", to: "d4", why: "cxd4 first releases the central tension on Black's terms — after cxd4 Black equalizes, while ...Nc6 allows d5 with a clear White edge." },
  },
];
