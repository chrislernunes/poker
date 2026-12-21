import { createFileRoute } from "@tanstack/react-router";
import { LobbyScreen } from "@/components/poker/lobby";

export const Route = createFileRoute("/lobby")({ component: LobbyScreen });
