import { createFileRoute } from "@tanstack/react-router";
import { PlayerScreen } from "@/components/poker/player";

export const Route = createFileRoute("/player/$id")({
  component: function PlayerRoute() {
    const { id } = Route.useParams();
    return <PlayerScreen id={id} />;
  },
});
