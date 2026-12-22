export const CLOTHS = [
  "oxblood",
  "sapphire",
  "emerald",
  "amethyst",
  "obsidian",
  "white",
  "pink",
  "orange",
] as const;

export type ClothId = (typeof CLOTHS)[number];

export type ClothTheme = {
  id: ClothId;
  label: string;
  swatch: string;
  outer: string;
  outerBorder: string;
  inner: string;
  accent: string;
  stripeA: string;
  stripeB: string;
  angle: number;
  glow: string;
  dealer: string;
  pill: string;
  pillInk: string;
  feltInk: string;
  potNum: string;
  hand: string;
  turn: string;
  shadow: string;
  face: string;
  faceShadow: string;
  puck: string;
  puckInk: string;
  dash: string;
};

const dark = {
  pillInk: "#f4efe2",
  shadow: "0 18px 40px #000",
  face: "#f6f2e8",
  faceShadow: "0 6px 14px #000a",
  puck: "#f4efe2",
  puckInk: "#11100d",
  dash: "#f4efe2",
};

export const CLOTH_THEMES: Record<ClothId, ClothTheme> = {
  oxblood: {
    id: "oxblood",
    label: "Oxblood",
    swatch: "#6e1424",
    outer: "#0b0b0a",
    outerBorder: "#5d5038",
    inner: "#050505",
    accent: "#c7c7cc",
    stripeA: "#6e1424",
    stripeB: "#912b3c",
    angle: 45,
    glow: "#e5e5ea",
    dealer: "#d1d1d6",
    pill: "#0b0b0a",
    feltInk: "#c7c7cc",
    potNum: "#e5e5ea",
    hand: "#d1d1d6",
    turn: "#e5e5ea",
    ...dark,
  },
  sapphire: {
    id: "sapphire",
    label: "Sapphire",
    swatch: "#14306b",
    outer: "#070d1a",
    outerBorder: "#46566f",
    inner: "#0a1830",
    accent: "#b9c6da",
    stripeA: "#14306b",
    stripeB: "#2a4d96",
    angle: 135,
    glow: "#dfe9fb",
    dealer: "#c3d0e6",
    pill: "#070d1a",
    feltInk: "#b9c6da",
    potNum: "#dfe9fb",
    hand: "#c3d0e6",
    turn: "#dfe9fb",
    ...dark,
  },
  emerald: {
    id: "emerald",
    label: "Emerald",
    swatch: "#0c4a35",
    outer: "#06120e",
    outerBorder: "#4d5a40",
    inner: "#0a2a20",
    accent: "#c7c7cc",
    stripeA: "#0c4a35",
    stripeB: "#176b4d",
    angle: 90,
    glow: "#e5e5ea",
    dealer: "#d1d1d6",
    pill: "#06120e",
    feltInk: "#c7c7cc",
    potNum: "#e5e5ea",
    hand: "#d1d1d6",
    turn: "#e5e5ea",
    ...dark,
  },
  amethyst: {
    id: "amethyst",
    label: "Amethyst",
    swatch: "#43206b",
    outer: "#0f0919",
    outerBorder: "#6a4b5e",
    inner: "#1e1030",
    accent: "#c7c7cc",
    stripeA: "#43206b",
    stripeB: "#63359a",
    angle: 60,
    glow: "#e5e5ea",
    dealer: "#d1d1d6",
    pill: "#0f0919",
    feltInk: "#c7c7cc",
    potNum: "#e5e5ea",
    hand: "#d1d1d6",
    turn: "#e5e5ea",
    ...dark,
  },
  obsidian: {
    id: "obsidian",
    label: "Obsidian",
    swatch: "#0d4a50",
    outer: "#0a0a0b",
    outerBorder: "#5a4030",
    inner: "#101214",
    accent: "#c98452",
    stripeA: "#0d4a50",
    stripeB: "#17707a",
    angle: 0,
    glow: "#f2b688",
    dealer: "#dfa075",
    pill: "#0a0a0b",
    feltInk: "#c98452",
    potNum: "#f2b688",
    hand: "#dfa075",
    turn: "#f2b688",
    ...dark,
  },
  white: {
    id: "white",
    label: "White",
    swatch: "#fbfaf7",
    outer: "#ffffff",
    outerBorder: "#d8cfb8",
    inner: "#d1d1d6",
    accent: "#c7c7cc",
    stripeA: "#6e1424",
    stripeB: "#912b3c",
    angle: 45,
    glow: "#48484a",
    dealer: "#d1d1d6",
    pill: "#14130f",
    pillInk: "#f4efe2",
    feltInk: "#48484a",
    potNum: "#48484a",
    hand: "#48484a",
    turn: "#e5e5ea",
    shadow: "0 18px 40px #0000001f",
    face: "#ffffff",
    faceShadow: "0 6px 14px #0004",
    puck: "#17150f",
    puckInk: "#fff",
    dash: "#fff",
  },
  pink: {
    id: "pink",
    label: "Pink",
    swatch: "#b0246a",
    outer: "#1c0613",
    outerBorder: "#7a3a5c",
    inner: "#4a1032",
    accent: "#f29ac4",
    stripeA: "#b0246a",
    stripeB: "#d8458a",
    angle: 45,
    glow: "#ffd0e4",
    dealer: "#f8b8d6",
    pill: "#1c0613",
    feltInk: "#f29ac4",
    potNum: "#ffd0e4",
    hand: "#f8b8d6",
    turn: "#ffd0e4",
    ...dark,
  },
  orange: {
    id: "orange",
    label: "Orange",
    swatch: "#e2691d",
    outer: "#1b0b02",
    outerBorder: "#7a4a2a",
    inner: "transparent",
    accent: "#ff9f45",
    stripeA: "#b84a0c",
    stripeB: "#e2691d",
    angle: 45,
    glow: "#ffd2a1",
    dealer: "#ffbb75",
    pill: "#1b0b02",
    feltInk: "#ff9f45",
    potNum: "#ffd2a1",
    hand: "#ffbb75",
    turn: "#ffd2a1",
    ...dark,
  },
};
