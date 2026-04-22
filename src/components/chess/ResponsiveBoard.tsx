import { useEffect, useRef, useState } from "react";
import { Chessboard } from "react-chessboard";
import type { MoveQuality } from "@/lib/sample-game";
import { getStampImage, getStampLabel } from "./MoveQualityStamp";

type Arrow = [string, string, string?];

interface ResponsiveBoardProps {
  position: string;
  onPieceDrop?: (sourceSquare: string, targetSquare: string) => boolean;
  onSquareClick?: (square: string) => void;
  customArrows?: Arrow[];
  customSquareStyles?: Record<string, React.CSSProperties>;
  arePiecesDraggable?: boolean;
  /** Square (e.g. "e4") to overlay a quality stamp on (the just-played move's destination). */
  stampSquare?: string | null;
  stampQuality?: MoveQuality | null;
  /** Whether the board is flipped (black at bottom). */
  boardOrientation?: "white" | "black";
}

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

function squareToOffsets(square: string, orientation: "white" | "black") {
  // returns {col, row} where col 0..7 left-to-right and row 0..7 top-to-bottom
  if (square.length < 2) return null;
  const file = square[0].toLowerCase();
  const rank = parseInt(square[1], 10);
  const fileIdx = FILES.indexOf(file as (typeof FILES)[number]);
  if (fileIdx < 0 || isNaN(rank)) return null;
  const col = orientation === "white" ? fileIdx : 7 - fileIdx;
  const row = orientation === "white" ? 8 - rank : rank - 1;
  return { col, row };
}

/**
 * react-chessboard v4 needs an explicit `boardWidth` in pixels — without one
 * the SVG layer collapses to 0. We measure the parent and feed it through.
 * Classic wooden square palette for the vintage theme.
 *
 * Also overlays a quality "stamp" image on the destination square of the
 * just-played move (top-right corner), like Chess.com's review badges.
 */
export function ResponsiveBoard({
  position,
  onPieceDrop,
  onSquareClick,
  customArrows,
  customSquareStyles,
  arePiecesDraggable = true,
  stampSquare,
  stampQuality,
  boardOrientation = "white",
}: ResponsiveBoardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState(480);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const next = Math.max(240, Math.floor(Math.min(rect.width, rect.height || rect.width)));
      setSize(next);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  const squareSize = size / 8;
  const stampOffsets =
    stampSquare && stampQuality ? squareToOffsets(stampSquare, boardOrientation) : null;
  const stampSize = squareSize * 0.55;

  return (
    <div
      ref={containerRef}
      className="relative w-full"
      style={{ aspectRatio: "1 / 1" }}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative" style={{ width: size, height: size }}>
          <Chessboard
            position={position}
            onPieceDrop={onPieceDrop}
            onSquareClick={onSquareClick}
            arePiecesDraggable={arePiecesDraggable}
            animationDuration={200}
            boardWidth={size}
            boardOrientation={boardOrientation}
            customArrows={customArrows as never}
            customSquareStyles={customSquareStyles}
            customBoardStyle={{
              borderRadius: "0.375rem",
              boxShadow:
                "0 0 0 8px #3b2a1a, 0 0 0 10px #6b4a2b, 0 12px 32px rgba(40,24,10,0.45)",
            }}
            customDarkSquareStyle={{ backgroundColor: "#8b5a2b" }}
            customLightSquareStyle={{ backgroundColor: "#f0d9b5" }}
          />

          {stampOffsets && stampQuality && (
            <img
              key={`${stampSquare}-${stampQuality}`}
              src={getStampImage(stampQuality)}
              alt={`${getStampLabel(stampQuality)} move`}
              className="pointer-events-none absolute z-20 animate-in fade-in zoom-in-50 duration-300"
              style={{
                width: stampSize,
                height: stampSize,
                // Anchor stamp slightly outside the top-right corner of the destination square
                left: stampOffsets.col * squareSize + squareSize - stampSize * 0.55,
                top: stampOffsets.row * squareSize - stampSize * 0.25,
                filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.45))",
              }}
              draggable={false}
            />
          )}
        </div>
      </div>
    </div>
  );
}
