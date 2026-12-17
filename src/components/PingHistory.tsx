"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, CheckCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { AvatarData } from "@/lib/avatar";

type Ping = {
  id: string;
  sender_id: string;
  receiver_id: string;
  message: string | null;
  created_at: string;
  read_at: string | null;
};
export type People = Map<string, { name: string; avatar: AvatarData }>;
const LIMIT = 4;

function when(iso: string) {
  const d = new Date(iso);
  const t = d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (d.toDateString() === new Date().toDateString()) return t;
  return `${d.toLocaleDateString("id-ID", { day: "numeric", month: "short" })}, ${t}`;
}

export default function PingHistory({
  userId,
  people,
  renderAvatar,
  onRead,
}: {
  userId: string;
  people: People;
  renderAvatar: (a: AvatarData) => ReactNode;
  onRead: () => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<Ping[] | null>(null);
  const [openAll, setOpenAll] = useState<Set<string>>(new Set());

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase
        .from("circle_pings")
        .select("id, sender_id, receiver_id, message, created_at, read_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (!alive) return;
      setRows((data ?? []) as Ping[]); // sorotan "baru" tetap tampil di sesi ini
      await supabase.rpc("circle_mark_pings_read", { p_sender: null });
      if (alive) onRead();
    })();
    return () => {
      alive = false;
    };
  }, [supabase, onRead]);

  const groups = useMemo(() => {
    const m = new Map<string, Ping[]>();
    (rows ?? []).forEach((p) => {
      const other = p.sender_id === userId ? p.receiver_id : p.sender_id;
      const list = m.get(other) ?? [];
      list.push(p);
      m.set(other, list);
    });
    return [...m.entries()]; // urutan = ping terbaru lebih dulu
  }, [rows, userId]);

  if (rows === null)
    return <p className="text-sm font-medium opacity-60">Memuat…</p>;
  if (!groups.length)
    return (
      <p className="text-sm font-medium opacity-60">
        Belum ada ping. Colek temanmu lewat tombol bell.
      </p>
    );

  return (
    <div className="space-y-5 text-sm">
      {groups.map(([fid, list]) => {
        const p = people.get(fid);
        const unread = list.filter(
          (x) => x.receiver_id === userId && !x.read_at,
        ).length;
        const open = openAll.has(fid);
        const shown = open ? list : list.slice(0, LIMIT);
        return (
          <div key={fid}>
            <div className="mb-2 flex items-center gap-2.5">
              {p ? (
                <div
                  className={`h-9 w-9 shrink-0 overflow-hidden rounded-full ${p.avatar.background} text-sm`}
                >
                  {renderAvatar(p.avatar)}
                </div>
              ) : (
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#d9f99d] text-sm font-bold">
                  ?
                </div>
              )}
              <span className="truncate font-extrabold">
                {p?.name ?? "Teman lama"}
              </span>
              {unread > 0 && (
                <span className="rounded-full bg-gradient-to-br from-[#ffb02e] to-[#ff5a1a] px-2 py-0.5 text-[11px] font-extrabold">
                  {unread} baru
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              {shown.map((x) => {
                const mine = x.sender_id === userId;
                const isNew = !mine && !x.read_at;
                return (
                  <div
                    key={x.id}
                    className={`max-w-[85%] px-3 py-2 ${
                      mine
                        ? "ml-auto rounded-2xl rounded-br-md bg-[#1a2e05] text-[#d9f99d]"
                        : `glass-row rounded-2xl rounded-bl-md${isNew ? " ring-2 ring-[#ffb02e]" : ""}`
                    }`}
                  >
                    <p className="text-[13px] font-semibold">
                      {x.message ?? "Ping"}
                    </p>
                    <p className="mt-1 flex items-center justify-end gap-1 text-[10px] font-medium opacity-70">
                      {when(x.created_at)}
                      {mine &&
                        (x.read_at ? (
                          <>
                            <CheckCheck size={12} />
                            Dibaca
                          </>
                        ) : (
                          <>
                            <Check size={12} />
                            Terkirim
                          </>
                        ))}
                    </p>
                  </div>
                );
              })}
            </div>
            {list.length > LIMIT && (
              <button
                onClick={() =>
                  setOpenAll((s) => {
                    const n = new Set(s);
                    if (n.has(fid)) n.delete(fid);
                    else n.add(fid);
                    return n;
                  })
                }
                className="mt-2 text-xs font-bold underline"
              >
                {open ? "Ringkas" : `Tampilkan semua (${list.length})`}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
