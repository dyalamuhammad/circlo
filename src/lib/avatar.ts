export type AvatarType = "google" | "initial" | "emoji";

export type ProfileAvatarRow = {
  display_name: string | null;
  avatar_url: string | null;
  avatar_type: AvatarType | null;
  avatar_emoji: string | null;
};

export type AvatarData =
  | { kind: "photo"; url: string; letter: string }
  | { kind: "emoji"; emoji: string; letter: string }
  | { kind: "initial"; letter: string };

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
  if (
    p.avatar_type === "emoji" &&
    p.avatar_emoji &&
    EMOJIS.includes(p.avatar_emoji)
  )
    return { kind: "emoji", emoji: p.avatar_emoji, letter };
  if ((p.avatar_type ?? "google") === "google" && p.avatar_url)
    return { kind: "photo", url: p.avatar_url, letter };
  return { kind: "initial", letter };
}
