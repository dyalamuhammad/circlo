import type { AvatarData } from "@/lib/avatar";

export type Prox = "far" | "near" | "meet";
export type ProxEvent = {
  id: string;
  name: string;
  avatar: AvatarData;
  d: number;
  level: "near" | "meet";
  hero: boolean;
};

const subs = new Set<(e: ProxEvent) => void>();
export const subscribeProximity = (fn: (e: ProxEvent) => void) => {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
};
export const emitProximity = (e: ProxEvent) => subs.forEach((f) => f(e));

export const proxOf = (d: number): Prox =>
  d < 100 ? "meet" : d <= 500 ? "near" : "far";

export function distM(a: [number, number], b: [number, number]) {
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b[1] - a[1]),
    dLng = rad(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

// batas keluar dibuat lebih longgar supaya tidak kedip-kedip karena GPS goyang
export function nextState(d: number, prev: Prox): Prox {
  if (prev === "meet" ? d < 130 : d < 100) return "meet";
  if (prev !== "far" ? d < 560 : d < 500) return "near";
  return "far";
}
