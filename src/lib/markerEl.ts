import type { AvatarData } from "@/lib/avatar";

export function createMarkerEl(kind: "me" | "friend") {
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
  root.append(avatar, tail, ground);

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
  return { el: root, paint, setStale };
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
