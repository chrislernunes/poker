import { createFileRoute } from "@tanstack/react-router";
import { GroupScreen } from "@/components/poker/group";

export const Route = createFileRoute("/group/$id")({
  component: function GroupRoute() {
    const { id } = Route.useParams();
    return <GroupScreen id={id} />;
  },
});
