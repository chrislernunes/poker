import { AVATAR_IDS, type AvatarId } from "./format";

export type Friend = {
  id: string;
  name: string;
  avatar: AvatarId;
  online: boolean;
};

export type Group = {
  id: string;
  name: string;
  about: string;
  color: string;
  members: string[];
  openInvite: boolean;
};

export type ChatKind = "text" | "invite" | "system";

export type ChatMessage = {
  id: string;
  from: string;
  text: string;
  at: string;
  kind: ChatKind;
  table?: string;
};

type Store = {
  friends: Friend[];
  groups: Group[];
  messages: Record<string, ChatMessage[]>;
  requests: Friend[];
};

const KEY = "poker.social.v1";

const NAMES: Record<string, string> = {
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
  arjun: "Arjun",
};

export function friendName(id: string): string {
  return NAMES[id] ?? id;
}

function seedFriends(): Friend[] {
  return AVATAR_IDS.filter((id) => id !== "arjun").map((id, index) => ({
    id,
    name: NAMES[id] ?? id,
    avatar: id,
    online: index % 3 !== 2,
  }));
}

function seedGroups(): Group[] {
  return [
    { id: "nashedi", name: "Nashedi boys", about: "Let’s rave", color: "#43206b", members: ["marcus", "viktor", "meera", "sofia"], openInvite: true },
    { id: "friday", name: "Friday Night", about: "Table opens at 9", color: "#14306b", members: ["viktor", "kenji", "rafael"], openInvite: true },
    { id: "rats", name: "River Rats", about: "Never fold", color: "#0c4a35", members: ["meera", "isla", "noor"], openInvite: false },
    { id: "allin", name: "All-in Club", about: "No slow rolls", color: "#b84a0c", members: ["omar", "henrik", "zara"], openInvite: true },
    { id: "short", name: "Short Stack", about: "Small stakes", color: "#6e1424", members: ["sofia", "isla"], openInvite: true },
    { id: "felt", name: "The Felt", about: "Weekly league", color: "#0d4a50", members: ["rafael", "kenji", "marcus"], openInvite: true },
  ];
}

function seedMessages(): Record<string, ChatMessage[]> {
  return {
    "group:nashedi": [
      { id: "s1", from: "system", text: "grimmjow101 invited slajz3r", at: "2025-05-31T18:00:00.000Z", kind: "system" },
      { id: "s2", from: "system", text: "bubblyblyy invited timjoe52", at: "2025-09-20T18:00:00.000Z", kind: "system" },
      { id: "m1", from: "omar", text: "Let’s play a game 😛", at: "2025-09-16T22:55:00.000Z", kind: "text" },
      { id: "s3", from: "system", text: "litquidity invited vegboiii", at: "2026-07-11T18:00:00.000Z", kind: "system" },
    ],
    "direct:marcus": [
      { id: "d1", from: "marcus", text: "Table tonight?", at: isoHoursAgo(2), kind: "text" },
      { id: "d2", from: "you", text: "In. What stakes?", at: isoHoursAgo(1.9), kind: "text" },
      { id: "d3", from: "marcus", text: "The Ten. 50 / 100", at: isoHoursAgo(1.8), kind: "text" },
      { id: "d4", from: "marcus", text: "Marcus invited you", at: isoHoursAgo(1.7), kind: "invite", table: "the-ten" },
      { id: "d5", from: "you", text: "Joining now", at: isoHoursAgo(1.5), kind: "text" },
    ],
  };
}

function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600_000).toISOString();
}

function empty(): Store {
  return { friends: seedFriends(), groups: seedGroups(), messages: seedMessages(), requests: [] };
}

function read(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Store;
    if (!parsed.friends?.length) parsed.friends = seedFriends();
    if (!parsed.groups) parsed.groups = seedGroups();
    if (!parsed.messages) parsed.messages = seedMessages();
    if (!parsed.requests) parsed.requests = [];
    return parsed;
  } catch {
    return empty();
  }
}

function write(store: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* private browsing */
  }
  window.dispatchEvent(new Event("poker-social"));
}

export function loadSocial(): Store {
  return read();
}

export function friends(): Friend[] {
  return read().friends;
}

export function groups(): Group[] {
  return read().groups;
}

export function groupById(id: string): Group | null {
  return read().groups.find((group) => group.id === id) ?? null;
}

export function friendById(id: string): Friend | null {
  return read().friends.find((friend) => friend.id === id) ?? null;
}

export function thread(key: string): ChatMessage[] {
  return read().messages[key] ?? [];
}

export function createGroup(input: { name: string; about: string; openInvite: boolean; members: string[]; color?: string }): Group {
  const store = read();
  const group: Group = {
    id: `g-${Date.now().toString(36)}`,
    name: input.name.trim(),
    about: input.about.trim(),
    color: input.color || ["#43206b", "#6e1424", "#14306b", "#0c4a35", "#b84a0c"][store.groups.length % 5]!,
    members: input.members,
    openInvite: input.openInvite,
  };
  store.groups = [group, ...store.groups];
  store.messages[`group:${group.id}`] = [
    { id: `sys-${group.id}`, from: "system", text: "You created the group", at: new Date().toISOString(), kind: "system" },
  ];
  write(store);
  return group;
}

export function setOpenInvite(id: string, open: boolean) {
  const store = read();
  store.groups = store.groups.map((group) => (group.id === id ? { ...group, openInvite: open } : group));
  write(store);
}

export function sendMessage(key: string, from: string, text: string, extra?: Partial<ChatMessage>) {
  const clean = text.trim();
  if (!clean) return;
  const store = read();
  const list = store.messages[key] ?? [];
  list.push({
    id: `m-${Date.now().toString(36)}`,
    from,
    text: clean,
    at: new Date().toISOString(),
    kind: extra?.kind ?? "text",
    table: extra?.table,
  });
  store.messages[key] = list;
  write(store);
}

export function addFriend(name: string): Friend | null {
  const clean = name.trim();
  if (clean.length < 2) return null;
  const store = read();
  const id = clean.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12) || `f${Date.now().toString(36)}`;
  if (store.friends.some((friend) => friend.id === id)) return store.friends.find((friend) => friend.id === id) ?? null;
  const friend: Friend = { id, name: clean, avatar: "marcus", online: true };
  store.friends = [friend, ...store.friends];
  write(store);
  return friend;
}

export function requests(): Friend[] {
  return read().requests;
}

export function acceptRequest(id: string) {
  const store = read();
  const found = store.requests.find((friend) => friend.id === id);
  if (!found) return;
  store.requests = store.requests.filter((friend) => friend.id !== id);
  if (!store.friends.some((friend) => friend.id === id)) store.friends = [found, ...store.friends];
  write(store);
}
