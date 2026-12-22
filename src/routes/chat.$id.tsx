import { createFileRoute } from "@tanstack/react-router";
import { DirectChat } from "@/components/poker/chat";

export const Route = createFileRoute("/chat/$id")({
  component: function ChatRoute() {
    const { id } = Route.useParams();
    return <DirectChat id={id} />;
  },
});
