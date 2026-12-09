import type { AvatarData } from "@/lib/avatar";

const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="circlo-fg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff4d1a"/><stop offset=".55" stop-color="#ff9a2e"/><stop offset="1" stop-color="#ffe45c"/></linearGradient>
<symbol id="circlo-flame" viewBox="0 0 24 32">
<path d="M12 1c1.2 5 8 8.5 8 16.5a8 8 0 0 1-16 0c0-3.2 1.7-5.6 3.3-7.2.4 2.3 1.5 3.6 3 3.9C9.7 10.5 10.3 5.5 12 1z" fill="url(#circlo-fg)"/>
<path d="M12 16c.7 2.6 4 4 4 7.5a4 4 0 0 1-8 0c0-1.8 1-3 2-4 .3 1 .8 1.5 1.5 1.7-.2-1.8.1-3.8.5-5.2z" fill="#fff6c2" opacity=".9"/>
</symbol></defs></svg>`;

export function ensureSprite() {
  if (document.getElementById("circlo-sprite")) return;
  const d = document.createElement("div");
  d.id = "circlo-sprite";
  d.innerHTML = SPRITE;
  document.body.appendChild(d);
}

const el = (cls: string, html = "") => {
  const d = document.createElement("div");
  d.className = cls;
  d.innerHTML = html;
  return d;
};
const flame = (c: string) =>
  `<svg class="cf ${c}"><use href="#circlo-flame"/></svg>`;

export function createMarkerEl(kind: "me" | "friend") {
  ensureSprite();
  const root = document.createElement("div");
  root.className = `circlo-marker ${kind === "me" ? "is-me" : "is-friend"}`;

  const halo = document.createElement("div");
  halo.className = "circlo-halo";
  if (kind === "friend")
    halo.style.animationDelay = `-${(Math.random() * 2.4).toFixed(2)}s`;
  root.appendChild(halo);

  const avatar = document.createElement("div");
  avatar.className = "circlo-avatar";
  const tail = document.createElement("div");
  tail.className = "circlo-tail";
  const ground = document.createElement("div");
  ground.className = "circlo-ground";
  root.append(
    el("circlo-ring a"),
    el("circlo-ring b"),
    avatar,
    tail,
    ground,
    el("circlo-crown", flame("l") + flame("r") + flame("c")),
    el(
      "circlo-badge",
      `<svg width="12" height="16"><use href="#circlo-flame"/></svg>`,
    ),
  );

  const paint = (a: AvatarData) => {
    avatar.replaceChildren();
    avatar.className = `circlo-avatar ${a.background}`;
    avatar.classList.remove("is-emoji");
    if (a.kind === "photo") {
      const img = document.createElement("img");
      img.src = a.url;
      img.alt = "";
      img.referrerPolicy = "no-referrer";
      img.onerror = () => {
        avatar.textContent = a.letter;
      };
      avatar.appendChild(img);
    } else if (a.kind === "emoji") {
      avatar.classList.add("is-emoji");
      avatar.textContent = a.emoji;
    } else {
      avatar.textContent = a.letter;
    }
  };

  const setStale = (stale: boolean) => root.classList.toggle("is-stale", stale);
  const setProximity = (s: "far" | "near" | "meet") => (root.dataset.s = s);
  const countEl = el("circlo-count");
  root.appendChild(countEl);
  const setCount = (n: number) => {
    countEl.textContent = String(n);
    root.classList.toggle("has-count", n >= 1);
    root.dataset.count = String(n); // Tambahkan ini untuk CSS selector
  };
  return { el: root, paint, setStale, setProximity, setCount };
}

export function createChip(name: string, ageText: string, fresh: boolean) {
  const wrap = document.createElement("span");
  wrap.className = "circlo-chip";
  const dot = document.createElement("i");
  dot.className = `circlo-chip-dot${fresh ? " is-fresh" : ""}`;
  const text = document.createElement("span");
  text.textContent = `${name} · ${ageText}`;
  wrap.append(dot, text);
  return wrap;
}
