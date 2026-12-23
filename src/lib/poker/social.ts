import type { AvatarId } from "./format";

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

const KEY = "poker.social.v2";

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

const SAMPLES = ["marcus", "viktor", "meera", "sofia"] as const;
const SAMPLE_IDS = new Set<string>([
  "arjun", "marcus", "viktor", "meera", "sofia", "zara", "kenji", "rafael", "isla", "noor", "omar", "henrik",
]);

function seedFriends(): Friend[] {
  return SAMPLES.map((id, index) => ({
    id,
    name: NAMES[id] ?? id,
    avatar: id,
    online: index % 2 === 0,
  }));
}

function normalizeFriends(list: Friend[]): Friend[] {
  const real = list.filter((friend) => !SAMPLE_IDS.has(friend.id));
  const seen = new Set<string>();
  const merged = [...seedFriends(), ...real].filter((friend) => {
    if (seen.has(friend.id)) return false;
    seen.add(friend.id);
    return true;
  });
  return merged;
}

function seedGroups(): Group[] {
  return [
    { id: "nashedi", name: "Nashedi boys", about: "Let’s rave", color: "#43206b", members: ["marcus", "viktor", "meera", "sofia"], openInvite: true },
    { id: "friday", name: "Friday Night", about: "Table opens at 9", color: "#14306b", members: ["viktor", "kenji", "rafael", "omar"], openInvite: true },
  ];
}

function longChat(prefix: string, from: string, lines: string[]): ChatMessage[] {
  return lines.map((text, index) => ({
    id: `${prefix}-${index}`,
    from: index % 3 === 0 ? "you" : from,
    text,
    at: new Date(Date.now() - (lines.length - index) * 3600_000).toISOString(),
    kind: "text" as const,
  }));
}

function seedMessages(): Record<string, ChatMessage[]> {
  return {
    "group:nashedi": [
      { id: "s1", from: "system", text: "grimmjow101 invited slajz3r", at: "2025-05-31T18:00:00.000Z", kind: "system" },
      ...longChat("n", "marcus", [
        "Who’s in for tonight?",
        "I’m in. What stakes?",
        "The Ten. 50 / 100",
        "Count me in",
        "Same, bring chips",
        "Table is open",
        "On my way",
        "Don’t be late",
        "We’re starting in 10",
        "Seated",
        "Nice hand",
        "Again?",
        "One more",
        "I’m done, good game",
      ]),
      { id: "s2", from: "system", text: "bubblyblyy invited timjoe52", at: "2025-09-20T18:00:00.000Z", kind: "system" },
    ],
    "group:friday": longChat("f", "viktor", [
      "Friday table is set",
      "What time?",
      "9 sharp",
      "I’ll be there",
      "Same",
      "Bring the usual",
      "High rollers or the ten?",
      "The ten, keep it friendly",
      "Perfect",
      "See you then",
      "Don’t forget the buy-in",
      "Got it",
    ]),
    "direct:marcus": [
      { id: "d1", from: "marcus", text: "Table tonight?", at: isoHoursAgo(2), kind: "text" },
      { id: "d2", from: "you", text: "In. What stakes?", at: isoHoursAgo(1.9), kind: "text" },
      { id: "d3", from: "marcus", text: "The Ten. 50 / 100", at: isoHoursAgo(1.8), kind: "text" },
      { id: "d4", from: "marcus", text: "Marcus invited you", at: isoHoursAgo(1.7), kind: "invite", table: "singapore" },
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
    parsed.friends = normalizeFriends(parsed.friends);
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
  if (store.requests.some((friend) => friend.id === id)) return null;
  const friend: Friend = { id, name: clean, avatar: "marcus", online: true };
  store.requests = [friend, ...store.requests];
  write(store);
  return friend;
}

/** Record a player that was looked up in the database. Never invents a name. */
export function requestPlayer(player: { id: string; name: string; avatar: Friend["avatar"] }): "sent" | "friends" | "pending" {
  const store = read();
  if (store.friends.some((friend) => friend.id === player.id || friend.name.toLowerCase() === player.name.toLowerCase())) {
    return "friends";
  }
  if (store.requests.some((friend) => friend.id === player.id || friend.name.toLowerCase() === player.name.toLowerCase())) {
    return "pending";
  }
  store.requests = [{ id: player.id, name: player.name, avatar: player.avatar, online: true }, ...store.requests];
  write(store);
  return "sent";
}

export function unfriend(id: string) {
  const store = read();
  store.friends = store.friends.filter((friend) => friend.id !== id);
  delete store.messages[`direct:${id}`];
  write(store);
}

export function blockFriend(id: string) {
  unfriend(id);
}

export function deleteChat(id: string) {
  const store = read();
  delete store.messages[`direct:${id}`];
  write(store);
}

export function syncRealFriends(people: { id: string; name: string; avatar: Friend["avatar"] }[]) {
  const store = read();
  const real = people.filter((person) => person.id && person.name);
  const next = normalizeFriends([
    ...store.friends.filter((friend) => !real.some((person) => person.id === friend.id)),
    ...real.map((person) => ({ id: person.id, name: person.name, avatar: person.avatar, online: true })),
  ]);
  const same = next.length === store.friends.length && next.every((friend, index) => friend.id === store.friends[index]?.id && friend.name === store.friends[index]?.name);
  if (same) return;
  store.friends = next;
  write(store);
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
