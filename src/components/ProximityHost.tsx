"use client";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { subscribeProximity, type ProxEvent } from "@/lib/proximity";

type Hero = ProxEvent & { key: number };
const COLORS = ["#ff7a18", "#ffb02e", "#ffe45c", "#d9f99d", "#ffffff"];
const TEXT = { light: "#1a2e05", dark: "#f7fee7" } as const;
const Flame = ({ c }: { c: string }) => (
  <svg className={`cf ${c}`}>
    <use href="#circlo-flame" />
  </svg>
);

const HERO_WINDOW_MS = 20000;

type Theme = "light" | "dark" | "auto";

function useResolvedTheme(theme: Theme) {
  const [sysDark, setSysDark] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => setSysDark(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return theme === "auto" ? (sysDark ? "dark" : "light") : theme;
}

export default function ProximityHost({
  ready,
  theme = "auto",
}: {
  ready: boolean;
  theme?: Theme;
}) {
  const resolved = useResolvedTheme(theme);
  const readyRef = useRef(false);
  const readyAt = useRef(0);
  const queue = useRef<ProxEvent[]>([]);
  const run = useRef<(e: ProxEvent) => void>(() => {});
  const [hero, setHero] = useState<Hero | null>(null);
  const [toast, setToast] = useState<ProxEvent | null>(null);
  const [toastOn, setToastOn] = useState(false);
  const tToast = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tHero = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const show = (e: ProxEvent) => {
      setToast(e);
      setToastOn(true);
      clearTimeout(tToast.current);
      tToast.current = setTimeout(() => setToastOn(false), 3200);
    };
    run.current = (e) => {
      const heroOk = e.hero && Date.now() - readyAt.current < HERO_WINDOW_MS;
      if (!heroOk) return show(e);
      setHero({ ...e, key: Date.now() });
      clearTimeout(tHero.current);
      tHero.current = setTimeout(() => {
        setHero(null);
        show(e);
      }, 3000);
    };
    const off = subscribeProximity((e) => {
      if (!readyRef.current)
        queue.current.push(e); // splash belum selesai
      else run.current(e);
    });
    return () => {
      off();
      clearTimeout(tToast.current);
      clearTimeout(tHero.current);
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      readyRef.current = true;
      readyAt.current = Date.now();
      const q = queue.current.sort((a, b) => a.d - b.d);
      queue.current = [];
      const pick = q.find((e) => e.hero) ?? q[0]; // hero dulu, lalu yang terdekat
      if (pick) run.current(pick);
    }, 300);
    return () => clearTimeout(t);
  }, [ready]);

  const pieces = useMemo(
    () =>
      hero
        ? Array.from({ length: 30 }, (_, i) => {
            const a = Math.random() * Math.PI * 2,
              r = 110 + Math.random() * 150;
            return {
              dx: Math.cos(a) * r,
              dy: Math.sin(a) * r,
              rot: Math.random() * 720 - 360,
              c: COLORS[i % 5],
            };
          })
        : [],
    [hero?.key], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const a = hero?.avatar;
  return (
    <>
      {hero && a && (
        <div
          key={hero.key}
          data-prox-theme={resolved}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center"
        >
          <div className="hero-scrim" />
          <div className="hero-group">
            <div className="hero-wrap">
              <div className="hero-crown">
                <Flame c="l" />
                <Flame c="r" />
                <Flame c="c" />
              </div>
              <i className="hero-ring" />
              <i className="hero-ring" style={{ animationDelay: ".4s" }} />
              <i className="hero-ring" style={{ animationDelay: ".8s" }} />
              <div className={`hero-av ${a.background}`}>
                {a.kind === "photo" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={a.url}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : a.kind === "emoji" ? (
                  a.emoji
                ) : (
                  a.letter
                )}
              </div>
              <div className="hero-burst">
                {pieces.map((p, i) => (
                  <i
                    key={i}
                    className="hero-piece"
                    style={
                      {
                        background: p.c,
                        "--dx": `${p.dx}px`,
                        "--dy": `${p.dy}px`,
                        "--rot": `${p.rot}deg`,
                      } as CSSProperties
                    }
                  />
                ))}
              </div>
            </div>
            <div
              className="glass-bar hero-label"
              style={{ color: TEXT[resolved] }}
            >
              {hero.name} ada di dekatmu!
              <span>Cuma {hero.d} m, samperin gih</span>
            </div>
          </div>
        </div>
      )}

      <div
        role="status"
        aria-live="polite"
        data-prox-theme={resolved}
        style={{ color: TEXT[resolved] }}
        className={`glass-bar prox-toast fixed left-1/2 top-[calc(1rem+env(safe-area-inset-top,0px))] z-[58] flex w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-2xl p-3.5 transition duration-300 ${
          toastOn
            ? "translate-y-0 opacity-100"
            : "pointer-events-none -translate-y-[200%] opacity-0"
        }`}
      >
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
          style={{ background: "linear-gradient(160deg,#ffb02e,#ff5a1a)" }}
        >
          <svg width="18" height="24">
            <use href="#circlo-flame" />
          </svg>
        </span>
        <span className="min-w-0">
          <b className="block truncate text-sm font-extrabold">
            {toast?.level === "meet"
              ? `Kamu & ${toast.name} lagi ketemuan!`
              : `Kamu dekat dengan ${toast?.name}`}
          </b>
          <span className="block text-xs font-semibold opacity-70">
            {toast?.level === "meet"
              ? `Cuma ${toast.d} m, samperin gih`
              : `Sekitar ${toast?.d} m dari kamu`}
          </span>
        </span>
      </div>
    </>
  );
}
