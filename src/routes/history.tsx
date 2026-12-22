import { createFileRoute } from "@tanstack/react-router";
import { HistoryScreen } from "@/components/poker/history";

export const Route = createFileRoute("/history")({ component: HistoryScreen });
