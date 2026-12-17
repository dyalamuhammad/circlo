"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { agoLabel, reverseGeocode } from "@/lib/placeLabel";
import {
  BellRing,
  History,
  ArrowLeft,
  Check,
  CircleCheck,
  Info,
  MapPin,
  X,
  type LucideIcon,
} from "lucide-react";
import { distanceM, formatDistance } from "@/lib/distance";
import AvatarView from "@/components/AvatarView";
import {
  resolveAvatar,
  type AvatarData,
  type ProfileAvatarRow,
} from "@/lib/avatar";
import { toastPing, toastUndo } from "@/lib/toast";
import SwipeRow from "@/components/SwipeRow";
import { proxOf, type Prox } from "@/lib/proximity";
import { ensureSprite } from "@/lib/markerEl";
import PingHistory, { type People } from "@/components/PingHistory";

type Row = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted";
};
type Item = Row & { name: string; avatar: AvatarData };
export type Note = { text: string; ok: boolean; icon?: LucideIcon };

export const warn = (text: string): Note => ({ text, ok: false });

const PING_MESSAGES: Record<string, Note> = {
  ok: { text: "Ping terkirim", ok: true, icon: MapPin },
  no_subscription: warn("Teman ini belum mengaktifkan notifikasi."),
  not_friends: warn("Kalian belum berteman."),
  guest_not_allowed: warn("Guest tidak bisa mengirim ping."),
  delivery_failed: warn("Gagal mengirim, coba lagi nanti."),
};

export function Notice({ note }: { note: Note }) {
  const Icon = note.icon ?? (note.ok ? CircleCheck : Info);
  return (
    <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-[#1a2e05]">
      <Icon size={14} className="mt-px shrink-0" />
      <span className="opacity-80">{note.text}</span>
    </p>
  );
}

type Props = {
  userId: string;
  isGuest: boolean;
  onClose: () => void;
  onLocate: (id: string) => void;
  myLoc: { lat: number; lng: number } | null;
};

function FriendSkeleton() {
  return (
    <div
      className="glass-row flex min-h-[88px] items-center gap-3 rounded-2xl p-3"
      aria-hidden="true"
    >
      <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-[#1a2e05]/12" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="h-3.5 w-1/2 animate-pulse rounded-full bg-[#1a2e05]/12" />
        <div className="h-3 w-3/4 animate-pulse rounded-full bg-[#1a2e05]/10" />
        <div className="h-2.5 w-1/3 animate-pulse rounded-full bg-[#1a2e05]/10" />
      </div>
      <div className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-[#1a2e05]/10" />
    </div>
  );
}

export default function FriendsPanel({
  userId,
  isGuest,
  onClose,
  onLocate,
  myLoc,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<Item[]>([]);
  const [live, setLive] = useState<Set<string>>(new Set());
  const [info, setInfo] = useState<
    Record<string, { lat: number; lng: number; at: string }>
  >({});
  const [places, setPlaces] = useState<Record<string, string>>({});
  const [ringing, setRinging] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [leaving, setLeaving] = useState<Set<string>>(new Set());
  const [pinging, setPinging] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: rows } = await supabase
      .from("circle_friendships")
      .select("id, requester_id, addressee_id, status");
    const list = (rows ?? []) as Row[];
    const otherId = (r: Row) =>
      r.requester_id === userId ? r.addressee_id : r.requester_id;
    const ids = list.map(otherId);

    const profs = ids.length
      ? (
          await supabase
            .from("circle_profiles")
            .select(
              "id, display_name, avatar_url,avatar_type, avatar_emoji, avatar_background",
            )
            .in("id", ids)
        ).data
      : [];

    const profiles = new Map(
      (profs ?? []).map((p) => [p.id, p as ProfileAvatarRow & { id: string }]),
    );

    const { data: locs } = await supabase
      .from("circle_locations")
      .select("user_id, lat, lng, sharing, updated_at");
    const on = (locs ?? []).filter((l) => l.sharing);
    setLive(new Set(on.map((l) => l.user_id)));
    setInfo(
      Object.fromEntries(
        on.map((l) => [
          l.user_id,
          { lat: l.lat, lng: l.lng, at: l.updated_at },
        ]),
      ),
    );
    setItems(
      list.map((r) => {
        const p = profiles.get(otherId(r));
        return {
          ...r,
          name: p?.display_name ?? "User",
          avatar: resolveAvatar(p ?? {}),
        };
      }),
    );
  }, [supabase, userId]);

  useEffect(() => {
    if (!isGuest) load().finally(() => setLoading(false));
  }, [isGuest, load]);

  useEffect(() => {
    Object.entries(info).forEach(([id, p]) => {
      if (id === userId) return;
      reverseGeocode(p.lat, p.lng).then((name) =>
        setPlaces((prev) =>
          prev[id] === name ? prev : { ...prev, [id]: name },
        ),
      );
    });
  }, [info, userId]);

  useEffect(() => {
    ensureSprite();
  }, []);

  const accept = async (id: string) => {
    await supabase
      .from("circle_friendships")
      .update({ status: "accepted" })
      .eq("id", id);
    load();
  };

  const remove = async (id: string) => {
    await supabase.from("circle_friendships").delete().eq("id", id);
    load();
  };

  const swipeRemove = (i: Item) => {
    setLeaving((s) => new Set(s).add(i.id));
    toastUndo({
      text: `${i.name} dihapus`,
      onUndo: () =>
        setLeaving((s) => {
          const n = new Set(s);
          n.delete(i.id);
          return n;
        }),
      onCommit: async () => {
        await supabase.from("circle_friendships").delete().eq("id", i.id);
        window.dispatchEvent(new Event("circlo-friends-change"));
      },
    });
  };

  useEffect(() => {
    const h = () => {
      if (!isGuest) load();
    };
    window.addEventListener("circlo-friends-change", h);
    return () => window.removeEventListener("circlo-friends-change", h);
  }, [isGuest, load]);

  const ping = async (fid: string, name: string) => {
    setPinging(fid);
    try {
      const r = await fetch("/api/push/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ friendId: fid }),
      });
      const j = await r.json();
      const note =
        j.status === "rate_limited"
          ? warn(
              `Tunggu ${Math.ceil((j.retry_in ?? 60) / 60)} menit lagi sebelum ping lagi.`,
            )
          : (PING_MESSAGES[j.status] ?? warn("Gagal mengirim ping."));
      toastPing(note.ok ? `Ping terkirim ke ${name}` : note.text, note.ok);
      if (note.ok) {
        setRinging(fid);
        setTimeout(() => setRinging(null), 900);
      }
    } catch {
      toastPing("Gagal mengirim ping.", false);
    }
    setPinging(null);
  };

  const incoming = items.filter(
    (i) => i.status === "pending" && i.addressee_id === userId,
  );
  const outgoing = items.filter(
    (i) => i.status === "pending" && i.requester_id === userId,
  );
  const friends = items.filter((i) => i.status === "accepted");

  const proxRank = { meet: 0, near: 1, far: 2 } as const;
  const proxOfFriend = (i: (typeof friends)[number]): Prox => {
    const fid = i.requester_id === userId ? i.addressee_id : i.requester_id;
    return live.has(fid) && myLoc ? proxOf(distanceM(myLoc, info[fid])) : "far";
  };
  const sorted = [...friends].sort(
    (a, b) => proxRank[proxOfFriend(a)] - proxRank[proxOfFriend(b)],
  );

  const [view, setView] = useState<"main" | "history">("main");
  const [unread, setUnread] = useState(0);

  const loadUnread = useCallback(async () => {
    const { count } = await supabase
      .from("circle_pings")
      .select("id", { count: "exact", head: true })
      .eq("receiver_id", userId)
      .is("read_at", null);
    setUnread(count ?? 0);
  }, [supabase, userId]);

  useEffect(() => {
    if (!isGuest) loadUnread();
  }, [isGuest, loadUnread]);

  const people: People = useMemo(() => {
    const m: People = new Map();
    friends.forEach((i) => {
      const fid = i.requester_id === userId ? i.addressee_id : i.requester_id;
      m.set(fid, { name: i.name, avatar: i.avatar });
    });
    return m;
  }, [friends, userId]);

  return (
    <div className="glass-panel absolute inset-x-3 bottom-[calc(6.25rem+env(safe-area-inset-bottom,0px))] z-20 mx-auto max-h-[65dvh] max-w-md overflow-y-auto rounded-[2rem] p-5 text-[#1a2e05] dark:text-white">
      {" "}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-extrabold tracking-tight">
          {view === "history" ? "Riwayat ping" : "Teman"}
        </h2>
        <div className="flex items-center gap-2">
          {!isGuest &&
            (view === "history" ? (
              <button
                onClick={() => setView("main")}
                aria-label="Kembali"
                className="btn-glass flex h-9 w-9 items-center justify-center rounded-full"
              >
                <ArrowLeft size={16} />
              </button>
            ) : (
              <button
                onClick={() => setView("history")}
                aria-label="Riwayat ping"
                className="btn-glass relative flex h-9 w-9 items-center justify-center rounded-full"
              >
                <History size={16} />
                {unread > 0 && (
                  <span className="absolute -right-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-gradient-to-br from-[#ffb02e] to-[#ff5a1a] px-1 text-[10px] font-extrabold">
                    {unread}
                  </span>
                )}
              </button>
            ))}
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="btn-glass flex h-9 w-9 items-center justify-center rounded-full"
          >
            <X size={16} />
          </button>
        </div>
      </div>
      {isGuest ? (
        <p className="text-sm font-medium opacity-75">
          Guest tidak bisa berteman. Login dengan Google untuk memakai fitur
          ini.
        </p>
      ) : view === "history" ? (
        <PingHistory
          userId={userId}
          people={people}
          renderAvatar={(a) => <AvatarView a={a} />}
          onRead={loadUnread}
        />
      ) : (
        <div className="space-y-5 text-sm">
          {/* Permintaan masuk */}
          {incoming.length > 0 && (
            <div>
              <p className="mb-2 font-bold">Permintaan masuk</p>
              <div className="space-y-2">
                {incoming.map((i) => (
                  <div
                    key={i.id}
                    className="glass-row flex items-center justify-between gap-2 rounded-2xl p-2.5 pl-4"
                  >
                    <span className="truncate font-semibold">{i.name}</span>
                    <span className="flex shrink-0 gap-1.5">
                      <button
                        onClick={() => accept(i.id)}
                        className="btn-solid flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold"
                      >
                        <Check size={14} />
                        Terima
                      </button>
                      <button
                        onClick={() => remove(i.id)}
                        className="btn-glass rounded-xl px-3 py-1.5 text-xs font-bold"
                      >
                        Tolak
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Menunggu */}
          {outgoing.length > 0 && (
            <div>
              <p className="mb-2 font-bold">Menunggu diterima</p>
              <div className="space-y-2">
                {outgoing.map((i) => (
                  <div
                    key={i.id}
                    className="glass-row flex items-center justify-between gap-2 rounded-2xl p-2.5 pl-4"
                  >
                    <span className="truncate font-semibold">{i.name}</span>
                    <button
                      onClick={() => remove(i.id)}
                      className="btn-glass rounded-xl px-3 py-1.5 text-xs font-bold"
                    >
                      Batal
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Daftar teman */}
          <div>
            <p className="mb-2 font-bold">
              Teman{" "}
              {!loading && (
                <span className="ml-1 rounded-full bg-[#1a2e05] px-2 py-0.5 text-xs text-[#d9f99d]">
                  {friends.length}
                </span>
              )}
            </p>

            {!loading && friends.length === 0 && (
              <p className="font-medium opacity-60">Belum ada teman.</p>
            )}

            <div className="mt-2 space-y-2" aria-busy={loading}>
              {loading && [0, 1, 2].map((n) => <FriendSkeleton key={n} />)}
              {sorted.map((i) => {
                const fid =
                  i.requester_id === userId ? i.addressee_id : i.requester_id;

                const isLive = live.has(fid);

                const dm = isLive && myLoc ? distanceM(myLoc, info[fid]) : null;
                const dist = dm !== null ? formatDistance(dm) : null;
                const prox: Prox = dm !== null ? proxOf(dm) : "far";

                const place = isLive ? places[fid] : null;
                const lastSeen = isLive ? agoLabel(info[fid].at) : null;

                return (
                  <SwipeRow
                    key={i.id}
                    label={i.name}
                    leaving={leaving.has(i.id)}
                    canActivate={isLive}
                    onActivate={() => onLocate(fid)}
                    onDelete={() => swipeRemove(i)}
                    prox={prox}
                  >
                    <div className="av-fx relative shrink-0" data-prox={prox}>
                      <div
                        className={`fx-av h-12 w-12 overflow-hidden rounded-full ${i.avatar.background} text-base`}
                      >
                        <AvatarView a={i.avatar} />
                      </div>
                      {prox !== "far" && (
                        <span className="fx-badge">
                          <svg width="9" height="12">
                            <use href="#circlo-flame" />
                          </svg>
                        </span>
                      )}
                    </div>

                    {/* Informasi teman */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[15px] font-extrabold">
                          {i.name}
                        </span>

                        {dist && (
                          <span className="shrink-0 text-xs font-bold text-[#52732c] dark:text-[#a3e635]">
                            {dist}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 truncate text-xs font-semibold opacity-65">
                        {place ? `${place}` : "Lokasi tidak tersedia"}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] font-medium">
                        <span className="opacity-55">{lastSeen}</span>
                        {prox !== "far" && (
                          <span
                            className={`fx-tag ${prox === "meet" ? "is-meet" : ""}`}
                          >
                            <svg width="9" height="12">
                              <use href="#circlo-flame" />
                            </svg>
                            {prox === "meet" ? "Ketemuan" : "Dekat"}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          ping(fid, i.name);
                        }}
                        disabled={pinging === fid}
                        aria-label="Ping"
                        title="Ping"
                        className={`btn-glass flex h-10 w-10 items-center justify-center rounded-xl disabled:opacity-50 ${
                          ringing === fid ? "is-ringing" : ""
                        }`}
                      >
                        <BellRing size={17} />
                      </button>
                    </div>
                  </SwipeRow>
                );
              })}
            </div>
            {!loading && friends.length > 0 && (
              <p className="mt-2.5 text-center text-[11px] font-semibold opacity-55">
                ← Geser kartu untuk menghapus teman →
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
