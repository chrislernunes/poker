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

export function sessionToken(): string {
  const existing = localStorage.getItem(KEY);
  if (existing && /^[a-zA-Z0-9-]{16,80}$/.test(existing)) return existing;
  const token = crypto.randomUUID();
  localStorage.setItem(KEY, token);
  return token;
}

export function savedName(): string {
  return localStorage.getItem(NAME) ?? "";
}

export function saveName(name: string) {
  localStorage.setItem(NAME, name);
}
