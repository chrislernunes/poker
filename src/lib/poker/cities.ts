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
  { code: "paris", name: "Paris", tagline: "The City of Light", sb: 1000, bb: 2000, buyIn: 200000, max: 6, tall: true, practice: false, gradient: "linear-gradient(160deg,#6a1844 0%,#3a1028 55%,#1a0812 100%)", cta: "Join" },
  { code: "london", name: "London", tagline: "The Big Smoke", sb: 750, bb: 1500, buyIn: 150000, max: 6, tall: false, practice: false, gradient: "linear-gradient(160deg,#3e4656 0%,#1a1e28 100%)", cta: "Join" },
  { code: "dubai", name: "Dubai", tagline: "The City of Gold", sb: 500, bb: 1000, buyIn: 100000, max: 6, tall: false, practice: false, gradient: "linear-gradient(160deg,#8a5414 0%,#3a2208 100%)", cta: "Join" },
  { code: "tokyo", name: "Tokyo", tagline: "The Neon Capital", sb: 250, bb: 500, buyIn: 50000, max: 6, tall: false, practice: false, gradient: "linear-gradient(160deg,#8c2432 0%,#2a0810 100%)", cta: "Join" },
  { code: "mumbai", name: "Mumbai", tagline: "The City of Dreams", sb: 100, bb: 200, buyIn: 20000, max: 6, tall: false, practice: false, gradient: "linear-gradient(160deg,#0e5c60 0%,#042226 100%)", cta: "Join" },
  { code: "new-york", name: "New York", tagline: "The Big Apple", sb: 25, bb: 50, buyIn: 5000, max: 6, tall: false, practice: false, gradient: "linear-gradient(160deg,#1a3a78 0%,#070e22 100%)", cta: "Join" },
  { code: "monte-carlo", name: "Monte Carlo", tagline: "Jewel of the Riviera", sb: 500, bb: 1000, buyIn: 100000, max: 6, tall: false, practice: false, gradient: "linear-gradient(160deg,#8a2034 0%,#2c0810 100%)", cta: "Join" },
  { code: "las-vegas", name: "Las Vegas", tagline: "Sin City", sb: 250, bb: 500, buyIn: 50000, max: 6, tall: false, practice: false, gradient: "linear-gradient(160deg,#163e8c 0%,#081228 100%)", cta: "Join" },
  { code: "singapore", name: "Singapore", tagline: "The Lion City", sb: 50, bb: 100, buyIn: 10000, max: 6, tall: false, practice: false, gradient: "linear-gradient(160deg,#146844 0%,#041c14 100%)", cta: "Join" },
  { code: "macau", name: "Macau", tagline: "The Las Vegas of the East", sb: 10, bb: 20, buyIn: 1000, max: 2, tall: false, practice: true, gradient: "linear-gradient(160deg,#542880 0%,#180a30 100%)", cta: "Play" },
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
