import type { AvatarData } from "@/lib/avatar";

export type GroupItem = { name: string; d: number; avatar: AvatarData | null };

function miniAvatar(a: AvatarData | null) {
  const d = document.createElement("div");
  d.className = `gchip-av ${a?.background ?? ""}`;
  if (!a) d.textContent = "?";
  else if (a.kind === "photo") {
    const img = document.createElement("img");
    img.src = a.url;
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.onerror = () => {
      d.replaceChildren();
      d.textContent = a.letter;
    };
    d.appendChild(img);
  } else d.textContent = a.kind === "emoji" ? a.emoji : a.letter;
  return d;
}

export function createGroupChip(items: GroupItem[]) {
  const root = document.createElement("div");
  root.className = "gchip";

  const head = document.createElement("div");
  head.className = "gchip-h";
  head.innerHTML = `<svg width="11" height="15"><use href="#circlo-flame"/></svg>`;
  head.append(`Lagi ketemuan · ${items.length} orang`);
  root.appendChild(head);

  items.forEach((it) => {
    const row = document.createElement("div");
    row.className = "gchip-r";
    const n = document.createElement("span");
    n.className = "gchip-n";
    n.textContent = it.name;
    const d = document.createElement("span");
    d.className = "gchip-d";
    d.textContent = `${it.d} m`;
    row.append(miniAvatar(it.avatar), n, d);
    root.appendChild(row);
  });
  return root;
}
