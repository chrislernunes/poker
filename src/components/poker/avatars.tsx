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
  leo: "Leo",
  ava: "Ava",
  daniel: "Daniel",
  lina: "Lina",
  ravi: "Ravi",
  priya: "Priya",
  hugo: "Hugo",
  chloe: "Chloe",
  mateo: "Mateo",
  yuki: "Yuki",
  kofi: "Kofi",
  amara: "Amara",
  jonas: "Jonas",
  elena: "Elena",
  amir: "Amir",
  nadia: "Nadia",
  theo: "Theo",
  freya: "Freya",
  luca: "Luca",
  camila: "Camila",
  idris: "Idris",
  zoya: "Zoya",
  nikhil: "Nikhil",
  ines: "Ines",
  felix: "Felix",
  maya: "Maya",
  andre: "Andre",
  layla: "Layla",
  hiro: "Hiro",
  sana: "Sana",
  samir: "Samir",
  clara: "Clara",
  oscar: "Oscar",
  ada: "Ada",
  tariq: "Tariq",
  ruby: "Ruby",
  mira: "Mira",
  tara: "Tara",
};

export function avatarLabel(id: AvatarId): string {
  return LABEL[id];
}

export function Portrait({
  id,
  size = 48,
  ring = false,
}: {
  id: AvatarId;
  size?: number;
  ring?: boolean;
}) {
  return (
    <img
      src={`/avatars/${id}.png`}
      width={size}
      height={size}
      alt=""
      draggable={false}
      aria-label={`${LABEL[id]} portrait`}
      className={ring ? "portrait ring" : "portrait"}
      style={{ width: size, height: size }}
    />
  );
}
