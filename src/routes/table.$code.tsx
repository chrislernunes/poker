import { createFileRoute } from "@tanstack/react-router";
import { TableScreen } from "@/components/poker/table";

export const Route = createFileRoute("/table/$code")({
  component: TableRoute,
});

function TableRoute() {
  const { code } = Route.useParams();
  return <TableScreen code={code} />;
}
