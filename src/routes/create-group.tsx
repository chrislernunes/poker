import { createFileRoute } from "@tanstack/react-router";
import { CreateGroupScreen } from "@/components/poker/create-group";

export const Route = createFileRoute("/create-group")({ component: CreateGroupScreen });
