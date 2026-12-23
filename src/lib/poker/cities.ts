export type CityCode =
  | "paris"
  | "london"
  | "dubai"
  | "tokyo"
  | "mumbai"
  | "new-york"
  | "monte-carlo"
  | "las-vegas"
  | "singapore"
  | "macau";

export type City = {
  code: CityCode;
  name: string;
  tagline: string;
  sb: number;
  bb: number;
  buyIn: number;
  max: number;
  tall: boolean;
  practice: boolean;
  gradient: string;
  cta: "Join" | "Play";
};

/** Lobby order and stakes from the city-table artboard. Do not restyle. */
export const CITIES: City[] = [
  { code: "paris", name: "Paris", tagline: "The City of Light", sb: 1000, bb: 2000, buyIn: 200000, max: 6, tall: true, practice: false, gradient: "linear-gradient(135deg,#5a1438,#1e0512)", cta: "Join" },
  { code: "london", name: "London", tagline: "The Big Smoke", sb: 750, bb: 1500, buyIn: 150000, max: 6, tall: false, practice: false, gradient: "linear-gradient(135deg,#3a3f4c,#0e1014)", cta: "Join" },
  { code: "dubai", name: "Dubai", tagline: "The City of Gold", sb: 500, bb: 1000, buyIn: 100000, max: 6, tall: false, practice: false, gradient: "linear-gradient(135deg,#7a4a12,#241303)", cta: "Join" },
  { code: "tokyo", name: "Tokyo", tagline: "The Neon Capital", sb: 250, bb: 500, buyIn: 50000, max: 6, tall: false, practice: false, gradient: "linear-gradient(135deg,#86202a,#2a0509)", cta: "Join" },
  { code: "mumbai", name: "Mumbai", tagline: "The City of Dreams", sb: 100, bb: 200, buyIn: 20000, max: 6, tall: false, practice: false, gradient: "linear-gradient(135deg,#0c4f55,#03191c)", cta: "Join" },
  { code: "new-york", name: "New York", tagline: "The Big Apple", sb: 25, bb: 50, buyIn: 5000, max: 6, tall: false, practice: false, gradient: "linear-gradient(135deg,#1c3566,#060d1f)", cta: "Join" },
  { code: "monte-carlo", name: "Monte Carlo", tagline: "Jewel of the Riviera", sb: 500, bb: 1000, buyIn: 100000, max: 6, tall: false, practice: false, gradient: "linear-gradient(135deg,#7c192c,#2a060d)", cta: "Join" },
  { code: "las-vegas", name: "Las Vegas", tagline: "Sin City", sb: 250, bb: 500, buyIn: 50000, max: 6, tall: false, practice: false, gradient: "linear-gradient(135deg,#1a3b80,#07112b)", cta: "Join" },
  { code: "singapore", name: "Singapore", tagline: "The Lion City", sb: 50, bb: 100, buyIn: 10000, max: 6, tall: false, practice: false, gradient: "linear-gradient(135deg,#10603f,#031a11)", cta: "Join" },
  { code: "macau", name: "Macau", tagline: "vs Computer", sb: 10, bb: 20, buyIn: 1000, max: 2, tall: false, practice: true, gradient: "linear-gradient(135deg,#4a2479,#15082a)", cta: "Play" },
];

export const CITY_ORDER = CITIES.map((city) => city.code);

/** Tables a player can open from chat. Computer practice is lobby-only. */
export const INVITE_TABLES = CITIES.filter((city) => !city.practice);

export function cityByCode(code: string): City | undefined {
  return CITIES.find((city) => city.code === code);
}

export function blindsLabel(sb: number, bb: number): string {
  return `${sb.toLocaleString("en-US")} / ${bb.toLocaleString("en-US")}`;
}
