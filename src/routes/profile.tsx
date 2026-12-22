import { createFileRoute } from "@tanstack/react-router";
import { ProfileScreen } from "@/components/poker/profile";

export const Route = createFileRoute("/profile")({ component: ProfileScreen });
