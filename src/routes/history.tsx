import { createFileRoute } from "@tanstack/react-router";
import { ProfileScreen } from "@/components/poker/profile";

export const Route = createFileRoute("/history")({ component: ProfileScreen });
