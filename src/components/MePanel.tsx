"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  LogOut,
  MapPin,
  Moon,
  Pencil,
  Sun,
  SunMoon,
  UserPlus,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { reverseGeocode } from "@/lib/placeLabel";
import NotifButton from "@/components/NotifButton";
import { Notice, warn, type Note } from "@/components/FriendsPanel";
import type { MapTheme } from "@/lib/mapTheme";
import AvatarView from "@/components/AvatarView";
import EmojiPicker, { EmojiClickData, Theme } from "emoji-picker-react";
import {
  AVATAR_GRADIENTS,
  type AvatarData,
  type AvatarType,
} from "@/lib/avatar";

const MESSAGES: Record<string, Note> = {
  requested: { text: "Permintaan terkirim", ok: true },
  accepted: { text: "Kalian sekarang berteman", ok: true },
  pending: warn("Permintaan sudah terkirim, menunggu diterima."),
  not_found: warn("Kode tidak ditemukan."),
  self: warn("Itu kode kamu sendiri."),
  target_is_guest: warn("User guest tidak bisa berteman."),
  guest_not_allowed: warn("Guest tidak bisa menambah teman."),
};

type Props = {
  userId: string;
  isGuest: boolean;
  name: string;
  email: string | null;
  sharing: boolean;
  onToggleSharing: () => void;
  myLoc: { lat: number; lng: number } | null;
  onLogout: () => void;
  onClose: () => void;
  mapTheme: MapTheme;
  onMapTheme: (t: MapTheme) => void;
  avatar: AvatarData;
  hasGooglePhoto: boolean;
  onAvatar: (
    type: AvatarType,
    emoji: string | null,
    background?: string,
  ) => Promise<void>;
};

export default function MePanel({
  userId,
  isGuest,
  name,
  email,
  avatar,
  hasGooglePhoto,
  sharing,
  onAvatar,
  onToggleSharing,
  myLoc,
  onLogout,
  onClose,
  mapTheme,
  onMapTheme,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [code, setCode] = useState("");
  const [input, setInput] = useState("");
  const [msg, setMsg] = useState<Note | null>(null);
  const [copied, setCopied] = useState(false);
  const [place, setPlace] = useState("");
  const [picking, setPicking] = useState(false);
  const [avatarTab, setAvatarTab] = useState<"emoji" | "bg" | "other">("emoji");

  const lat = myLoc?.lat;
  const lng = myLoc?.lng;

  useEffect(() => {
    if (lat == null || lng == null) return;
    reverseGeocode(lat, lng).then(setPlace);
  }, [lat, lng]);

  useEffect(() => {
    if (isGuest) return;
    supabase
      .from("circle_profiles")
      .select("invite_code")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => setCode(data?.invite_code ?? ""));
  }, [supabase, userId, isGuest]);

  const addFriend = async () => {
    if (!input.trim()) return;
    const { data, error } = await supabase.rpc("circle_add_friend_by_code", {
      p_code: input,
    });
    setMsg(
      error
        ? warn(error.message)
        : (MESSAGES[data as string] ?? warn(String(data))),
    );
    setInput("");
  };

  const copyCode = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  // Handler saat user pilih emoji dari picker
  const handleEmojiClick = (emojiData: EmojiClickData) => {
    onAvatar("emoji", emojiData.emoji);
  };

  const placeText = !myLoc
    ? "Lokasi belum terdeteksi"
    : place || "Lokasi terdeteksi";

  return (
    <div className="glass-panel absolute inset-x-3 bottom-[calc(6.25rem+env(safe-area-inset-bottom,0px))] z-20 mx-auto max-h-[65dvh] max-w-md overflow-y-auto rounded-[2rem] p-5 text-[#1a2e05] dark:text-white">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-extrabold tracking-tight">Saya</h2>
        <button
          onClick={onClose}
          aria-label="Tutup"
          className="btn-glass flex h-9 w-9 items-center justify-center rounded-full"
        >
          <X size={16} />
        </button>
      </div>

      <div className="space-y-4 text-sm">
        {/* Profil + lokasi */}
        <div className="glass-row flex items-center gap-3 rounded-2xl p-3">
          <button
            onClick={() => setPicking((v) => !v)}
            aria-label="Ubah avatar"
            aria-expanded={picking}
            className="relative h-14 w-14 shrink-0 text-lg"
          >
            <span
              className={`block h-full w-full overflow-hidden rounded-full  ${avatar.background}`}
            >
              <AvatarView a={avatar} />
            </span>
            <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1a2e05] dark:bg-white text-[#d9f99d] dark:text-[#1a2e05]">
              <Pencil size={11} />
            </span>
          </button>
          <div className="min-w-0">
            <p className="truncate text-base font-extrabold">{name}</p>
            <p className="truncate text-xs font-medium opacity-60">
              {email ?? "Akun tamu"}
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs font-semibold opacity-75">
              <MapPin size={12} className="shrink-0" />
              <span className="truncate">{placeText}</span>
            </p>
          </div>
        </div>

        {picking && (
          <div className="glass-row rounded-2xl p-3">
            {/* Tab Navigation */}
            <div
              className="mb-3 flex gap-1 rounded-xl bg-[#1a2e05]/10 dark:bg-white/10 p-1"
              role="tablist"
              aria-label="Pilih avatar"
            >
              {[
                { id: "emoji", label: "Emoji" },
                { id: "bg", label: "Background" },
                { id: "other", label: "Lainnya" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={avatarTab === tab.id}
                  onClick={() => setAvatarTab(tab.id as any)}
                  className={`flex flex-1 items-center justify-center rounded-lg py-2 text-xs font-bold transition ${
                    avatarTab === tab.id
                      ? "bg-[#1a2e05] dark:bg-white text-[#d9f99d] dark:text-[#1a2e05]"
                      : "text-[#1a2e05] dark:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            {avatarTab === "emoji" && (
              <div className="flex justify-center">
                <EmojiPicker
                  onEmojiClick={handleEmojiClick}
                  theme={
                    mapTheme === "dark"
                      ? Theme.DARK
                      : mapTheme === "light"
                        ? Theme.LIGHT
                        : Theme.AUTO
                  }
                  width="100%"
                  height="280px"
                  lazyLoadEmojis
                  searchPlaceholder="Cari emoji..."
                />
              </div>
            )}

            {avatarTab === "bg" && (
              <div className="grid grid-cols-8 gap-1.5">
                {AVATAR_GRADIENTS.map((bg) => (
                  <button
                    key={bg}
                    onClick={() =>
                      onAvatar(
                        avatar.kind === "emoji" ? "emoji" : "initial",
                        avatar.kind === "emoji" ? (avatar as any).emoji : null,
                        `bg-gradient-to-br ${bg}`,
                      )
                    }
                    className={`h-8 w-full rounded-lg bg-gradient-to-br ${bg} transition active:scale-95 ${
                      avatar.background === `bg-gradient-to-br ${bg}`
                        ? "ring-2 ring-[#1a2e05]"
                        : ""
                    }`}
                  />
                ))}
              </div>
            )}

            {avatarTab === "other" && (
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => onAvatar("initial", null)}
                  className="btn-glass flex-1 rounded-xl py-2 text-xs font-bold"
                >
                  Pakai inisial
                </button>
                {hasGooglePhoto && (
                  <button
                    onClick={() => onAvatar("google", null)}
                    className="btn-glass flex-1 rounded-xl py-2 text-xs font-bold"
                  >
                    Foto Google
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <div className="glass-row rounded-2xl p-3">
          <p className="mb-2 font-bold">Tampilan peta</p>
          <div
            className="flex gap-1 rounded-xl bg-[#1a2e05]/10 p-1"
            role="radiogroup"
            aria-label="Tampilan peta"
          >
            {(
              [
                ["light", "Terang", Sun],
                ["dark", "Gelap", Moon],
                ["auto", "Otomatis", SunMoon],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                role="radio"
                aria-checked={mapTheme === id}
                onClick={() => onMapTheme(id)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                  mapTheme === id
                    ? "bg-[#1a2e05] dark:bg-white text-[#d9f99d] dark:text-[#1a2e05]"
                    : "text-[#1a2e05] dark:text-white"
                }`}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Pengaturan */}
        {!isGuest && (
          <div className="glass-row divide-y divide-[#1a2e05]/10 rounded-2xl px-4">
            <div className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="font-bold">Bagikan lokasi</p>
                <p className="text-xs font-medium opacity-60">
                  {sharing
                    ? "Teman bisa melihatmu"
                    : "Disembunyikan dari teman"}
                </p>
              </div>
              <button
                role="switch"
                aria-checked={sharing}
                aria-label="Bagikan lokasi"
                onClick={onToggleSharing}
                className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                  sharing ? "bg-[#1a2e05]" : "bg-[#1a2e05]/25"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-6 w-6 rounded-full shadow transition-all ${
                    sharing ? "left-[22px] bg-[#d9f99d]" : "left-0.5 bg-white"
                  }`}
                />
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <p className="font-bold">Notifikasi</p>
              <div className="flex items-center gap-2">
                <NotifButton />
              </div>
            </div>
          </div>
        )}

        {/* Kode invite + tambah teman */}
        {isGuest ? (
          <p className="font-medium opacity-75">
            Guest tidak bisa menambah teman. Login dengan Google untuk memakai
            fitur ini.
          </p>
        ) : (
          <>
            <div>
              <p className="mb-1.5 font-semibold opacity-60">
                Kode invite kamu
              </p>
              <div className="glass-row flex items-center justify-between rounded-2xl py-2 pr-2 pl-4">
                <span className="font-mono text-xl font-bold tracking-widest">
                  {code}
                </span>
                <button
                  onClick={copyCode}
                  className="btn-glass flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? "Tersalin" : "Salin"}
                </button>
              </div>
            </div>

            <div>
              <div className="flex gap-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addFriend()}
                  placeholder="Kode teman"
                  className="glass-field w-full min-w-0 rounded-2xl px-4 py-3 font-semibold uppercase"
                />
                <button
                  onClick={addFriend}
                  className="btn-solid flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-3 font-bold"
                >
                  <UserPlus size={16} />
                  Tambah
                </button>
              </div>
              {msg && <Notice note={msg} />}
            </div>
          </>
        )}

        <button
          onClick={onLogout}
          className="btn-glass flex w-full items-center justify-center gap-2 rounded-2xl py-3 font-bold"
        >
          <LogOut size={16} />
          Keluar
        </button>
      </div>
    </div>
  );
}
