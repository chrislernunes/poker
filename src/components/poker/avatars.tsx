import { useId } from "react";
import { AVATAR_MARKUP } from "./avatar-markup";
import type { AvatarId } from "@/lib/poker/format";

const LABEL: Record<AvatarId, string> = {
  arjun: "Arjun",
  marcus: "Marcus",
  viktor: "Viktor",
  meera: "Meera",
  sofia: "Sofia",
  zara: "Zara",
  kenji: "Kenji",
  rafael: "Rafael",
  isla: "Isla",
  noor: "Noor",
  omar: "Omar",
  henrik: "Henrik",
};

export function avatarLabel(id: AvatarId): string {
  return LABEL[id];
}

export function Portrait({
  id,
  size = 48,
  ring = true,
}: {
  id: AvatarId;
  size?: number;
  ring?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const raw = AVATAR_MARKUP[id] ?? AVATAR_MARKUP.arjun ?? "";
  const html = raw
    .replace(/\bid="([^"]+)"/g, (_, token: string) => `id="${uid}${token}"`)
    .replace(/url\(#([^)]+)\)/g, (_, token: string) => `url(#${uid}${token})`);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={`${LABEL[id]} portrait`}
      className={ring ? "portrait ring" : "portrait"}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
