import { createFileRoute } from "@tanstack/react-router";
import { PeopleScreen } from "@/components/poker/people";

export const Route = createFileRoute("/people")({ component: PeopleScreen });
