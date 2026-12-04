export type AvatarType = "google" | "initial" | "emoji";
export const AVATAR_GRADIENTS = [
  "bg-[#d9f99d]",
  "from-blue-400 to-cyan-500",
  "from-green-400 to-emerald-500",
  "from-yellow-400 to-orange-500",
  "from-red-400 to-pink-500",
  "from-indigo-400 to-blue-500",
  "from-purple-400 to-pink-500",
  "from-teal-400 to-cyan-500",
  "from-orange-400 to-red-500",
  "from-lime-400 to-green-500",
  "from-fuchsia-400 to-purple-500",
  "from-rose-400 to-red-500",
  "from-sky-400 to-blue-500",
  "from-amber-400 to-yellow-500",
  "from-violet-400 to-indigo-500",
  "from-emerald-400 to-teal-500",
];
export type ProfileAvatarRow = {
  display_name: string | null;
  avatar_url: string | null;
  avatar_type: AvatarType | null;
  avatar_emoji: string | null;
  avatar_background: string | null; // TAMBAHKAN INI
};

export type AvatarData =
  | { kind: "photo"; url: string; letter: string; background: string }
  | { kind: "emoji"; emoji: string; letter: string; background: string }
  | { kind: "initial"; letter: string; background: string };

export const EMOJIS = [
  "😀",
  "😎",
  "🥳",
  "🤩",
  "😇",
  "🤓",
  "🥰",
  "😴",
  "🤠",
  "🤖",
  "👻",
  "🦊",
  "🐱",
  "🐶",
  "🐼",
  "🐸",
  "🦁",
  "🐧",
  "🐭",
  "🐙",
  "🌵",
  "🍀",
  "🌻",
  "🔥",
  "⭐",
  "🌈",
  "🍕",
  "🍩",
  "⚽",
  "🎧",
];

export function resolveAvatar(p: Partial<ProfileAvatarRow>): AvatarData {
  const letter = (p.display_name?.trim().charAt(0) || "?").toUpperCase();
  const background = p.avatar_background || "bg-[#d9f99d]"; // default tetap warna lama

  if (p.avatar_type === "emoji" && p.avatar_emoji)
    return { kind: "emoji", emoji: p.avatar_emoji, letter, background };

  if ((p.avatar_type ?? "google") === "google" && p.avatar_url)
    return { kind: "photo", url: p.avatar_url, letter, background };

  return { kind: "initial", letter, background };
}
