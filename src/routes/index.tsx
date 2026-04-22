import { createFileRoute } from "@tanstack/react-router";
import { ChessDashboard } from "@/components/chess/ChessDashboard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Gambit Coach — AI Chess Coaching Dashboard" },
      {
        name: "description",
        content:
          "Analyze your chess games with Stockfish, AI-powered coaching, and move-by-move grandmaster explanations.",
      },
      { property: "og:title", content: "Gambit Coach — AI Chess Coaching Dashboard" },
      {
        property: "og:description",
        content:
          "Stockfish analysis, evaluation bar, and a Grandmaster AI coach that explains every move.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  return <ChessDashboard />;
}
