import { CLOTHS, type ClothId } from "@/lib/poker/cloth";

export function fmt(n: number): string {
  return Math.abs(Math.trunc(n)).toLocaleString("en-US");
}

export function fmtSigned(n: number): string {
  if (n > 0) return `+${fmt(n)}`;
  if (n < 0) return `−${fmt(Math.abs(n))}`;
  return "0";
}

export function whenLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const hm = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return `Today ${hm}`;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

const KEY = "poker.token";
const NAME = "poker.name";
let memoryToken = "";
let memoryName = "";

function readStore(key: string): string {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function writeStore(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private browsing */
  }
}

function cookieGet(name: string): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1] ?? "") : "";
}

function cookieSet(name: string, value: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=31536000; Path=/; SameSite=Lax`;
}

export function sessionToken(): string {
  const fromStore = memoryToken || readStore(KEY) || cookieGet("poker_token");
  if (fromStore && /^[a-zA-Z0-9-]{16,80}$/.test(fromStore)) {
    memoryToken = fromStore;
    writeStore(KEY, fromStore);
    cookieSet("poker_token", fromStore);
    return fromStore;
  }
  const token = crypto.randomUUID();
  memoryToken = token;
  writeStore(KEY, token);
  cookieSet("poker_token", token);
  return token;
}

export function savedName(): string {
  return memoryName || readStore(NAME) || cookieGet("poker_name") || "";
}

export function saveName(name: string) {
  memoryName = name;
  writeStore(NAME, name);
  cookieSet("poker_name", name);
}

export function session(): { token: string; nickname: string } {
  return { token: sessionToken(), nickname: savedName() };
}

const CHIPS = "poker.chips";

export function cachedChips(): number | null {
  try {
    const raw = localStorage.getItem(CHIPS);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : null;
  } catch {
    return null;
  }
}

export function saveChips(n: number) {
  try {
    localStorage.setItem(CHIPS, String(Math.trunc(n)));
  } catch {
    /* private browsing */
  }
}

export function tidyName(name: string): string | null {
  const t = name.replace(/\s+/g, " ").trim().slice(0, 14);
  if (t.length < 2 || !/^[A-Za-z0-9][A-Za-z0-9 .'-]{0,13}$/.test(t)) return null;
  return t;
}

export type Cloth = ClothId;
export type FontStyle = "classic" | "modern" | "royal";
export type Appearance = "dark" | "light";
export const AVATAR_IDS = [
  "arjun",
  "marcus",
  "viktor",
  "meera",
  "sofia",
  "zara",
  "kenji",
  "rafael",
  "isla",
  "noor",
  "omar",
  "henrik",
  "leo",
  "ava",
  "daniel",
  "lina",
  "ravi",
  "priya",
  "hugo",
  "chloe",
  "mateo",
  "yuki",
  "kofi",
  "amara",
  "jonas",
  "elena",
  "amir",
  "nadia",
  "theo",
  "freya",
  "luca",
  "camila",
  "idris",
  "zoya",
  "nikhil",
  "ines",
  "felix",
  "maya",
  "andre",
  "layla",
  "hiro",
  "sana",
  "samir",
  "clara",
  "oscar",
  "ada",
  "tariq",
  "ruby",
  "mira",
  "tara",
] as const;

export type AvatarId = (typeof AVATAR_IDS)[number];

const CLOTH = "poker.cloth";
const FONT = "poker.font";
const APPEARANCE = "poker.appearance";
const AVATAR = "poker.avatar";

const LEGACY_CLOTH: Record<string, Cloth> = {
  green: "emerald",
  red: "oxblood",
  grey: "obsidian",
  blue: "sapphire",
  white: "white",
};

export function savedCloth(): Cloth {
  const value = readStore(CLOTH);
  if ((CLOTHS as readonly string[]).includes(value)) return value as Cloth;
  return LEGACY_CLOTH[value] ?? "oxblood";
}

export function saveCloth(cloth: Cloth) {
  writeStore(CLOTH, cloth);
  if (typeof window !== "undefined") window.dispatchEvent(new Event("poker-look"));
}

export function savedFont(): FontStyle {
  const value = readStore(FONT);
  if (value === "modern") return "modern";
  if (value === "royal" || value === "editorial") return "royal";
  return "classic";
}

export function saveFont(font: FontStyle) {
  writeStore(FONT, font);
  if (typeof window !== "undefined") window.dispatchEvent(new Event("poker-look"));
}

export function savedAppearance(): Appearance {
  return readStore(APPEARANCE) === "light" ? "light" : "dark";
}

export function saveAppearance(appearance: Appearance) {
  writeStore(APPEARANCE, appearance);
  if (typeof window !== "undefined") window.dispatchEvent(new Event("poker-look"));
}

export function savedAvatar(): AvatarId {
  const value = readStore(AVATAR);
  return (AVATAR_IDS as readonly string[]).includes(value) ? (value as AvatarId) : "arjun";
}

export function saveAvatar(id: AvatarId) {
  writeStore(AVATAR, id);
  if (typeof window !== "undefined") window.dispatchEvent(new Event("poker-look"));
}

export function clearLocalPlayer() {
  memoryToken = "";
  memoryName = "";
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(NAME);
    localStorage.removeItem(CHIPS);
    localStorage.removeItem("poker.social.v2");
  } catch {
    /* private browsing */
  }
  if (typeof document !== "undefined") {
    document.cookie = "poker_token=; Max-Age=0; Path=/; SameSite=Lax";
    document.cookie = "poker_name=; Max-Age=0; Path=/; SameSite=Lax";
  }
}
