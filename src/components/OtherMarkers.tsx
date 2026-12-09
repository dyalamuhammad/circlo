"use client";
import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import { createClient } from "@/lib/supabase/client";
import { resolveAvatar, type ProfileAvatarRow } from "@/lib/avatar";
import { createChip, createMarkerEl } from "@/lib/markerEl";
import type { AvatarData } from "@/lib/avatar";
import { distM, nextState, emitProximity, type Prox } from "@/lib/proximity";
import { createGroupChip } from "@/lib/groupChip";

type Loc = {
  user_id: string;
  lat: number;
  lng: number;
  sharing: boolean;
  updated_at: string;
};
type Entry = {
  marker: maplibregl.Marker;
  popup: maplibregl.Popup;
  paint: ReturnType<typeof createMarkerEl>["paint"];
  setStale: (s: boolean) => void;
  name: string;
  updatedAt: number;
  setProximity: (s: Prox) => void;
  avatar: AvatarData | null;
  ready: boolean;
  prox: Prox;
};

const STALE_MS = 60 * 60 * 1000;

const RANK = { far: 0, near: 1, meet: 2 } as const;

function ago(ms: number) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  return `${Math.floor(h / 24)} hari lalu`;
}

export default function OtherMarkers({
  map,
  userId,
  focus,
  myPosRef,
  onOpenFriends,
}: {
  map: maplibregl.Map;
  userId: string;
  focus: { id: string; n: number } | null;
  myPosRef: { current: [number, number] | null };
  onOpenFriends?: () => void;
}) {
  const entriesRef = useRef<Map<string, Entry>>(new Map());

  useEffect(() => {
    const supabase = createClient();
    const entries = entriesRef.current;
    let alive = true;

    const refreshStyle = (e: Entry) => {
      const age = Date.now() - e.updatedAt;
      e.setStale(age > STALE_MS);
      e.popup.setDOMContent(createChip(e.name, ago(age), age <= STALE_MS));
    };

    const decorate = async (id: string, e: Entry) => {
      const { data } = await supabase
        .from("circle_profiles")
        .select(
          "display_name, avatar_url, avatar_type, avatar_emoji, avatar_background",
        )
        .eq("id", id)
        .maybeSingle();
      if (!data || !alive) return;
      const p = data as ProfileAvatarRow;
      e.name = p.display_name ?? "Teman";
      const a = resolveAvatar(p);
      e.avatar = a;
      e.paint(a);
      e.ready = true;
      refreshStyle(e);
      evaluate();
    };

    const remove = (id: string) => {
      entries.get(id)?.marker.remove();
      entries.delete(id);
    };

    const openedAt = Date.now();
    let heroDone = false;

    type Group = {
      marker: maplibregl.Marker;
      popup: maplibregl.Popup;
      paint: ReturnType<typeof createMarkerEl>["paint"];
      setCount: (n: number) => void;
      nearestId: string;
    };
    const grp: { cur: Group | null } = { cur: null };

    const updateGroup = (me: [number, number]) => {
      const mem: { id: string; e: Entry; d: number; ll: maplibregl.LngLat }[] =
        [];
      entries.forEach((e, id) => {
        e.marker.getElement().classList.remove("is-grouped");
        if (e.prox !== "meet" || !e.ready || !e.avatar) return;
        const ll = e.marker.getLngLat();
        mem.push({ id, e, ll, d: Math.round(distM(me, [ll.lng, ll.lat])) });
      });

      // 🔍 DEBUG: Buka Console browser (F12) untuk melihat ini
      console.log("DEBUG Group: Jumlah teman 'meet' =", mem.length);
      console.log(
        "DEBUG Group: Status prox semua teman:",
        Array.from(entries.values()).map((e) => ({
          name: e.name,
          prox: e.prox,
        })),
      );

      if (mem.length < 1) {
        grp.cur?.marker.remove();
        grp.cur = null;
        return;
      }
      mem.forEach((m) => m.e.marker.getElement().classList.add("is-grouped"));
      mem.sort((a, b) => a.d - b.d);

      if (!grp.cur) {
        const g = createMarkerEl("friend");
        g.setProximity("meet");
        const popup = new maplibregl.Popup({
          closeButton: false,
          offset: [0, -54],
          anchor: "bottom",
          className: "circlo-popup",
        });
        const marker = new maplibregl.Marker({
          element: g.el,
          anchor: "bottom",
        }).setPopup(popup);
        grp.cur = {
          marker,
          popup,
          paint: g.paint,
          setCount: g.setCount,
          nearestId: "",
        };
      }
      const g = grp.cur;
      const lng = mem.reduce((s, m) => s + m.ll.lng, 0) / mem.length;
      const lat = mem.reduce((s, m) => s + m.ll.lat, 0) / mem.length;
      g.marker.setLngLat([lng, lat]).addTo(map);
      g.setCount(mem.length + 1);
      if (g.nearestId !== mem[0].id) {
        g.nearestId = mem[0].id;
        g.paint(mem[0].e.avatar!); // avatar teman terdekat denganmu
      }
      g.popup.setDOMContent(
        createGroupChip(
          mem.map((m) => ({ name: m.e.name, d: m.d, avatar: m.e.avatar })),
        ),
      );
    };

    const evaluate = () => {
      const me = myPosRef.current;
      if (!me || !alive) return;
      const risers: { e: Entry; id: string; d: number; to: Prox }[] = [];
      entries.forEach((e, id) => {
        if (!e.ready) return;
        const p = e.marker.getLngLat();
        const d = Math.round(distM(me, [p.lng, p.lat]));
        const stale = Date.now() - e.updatedAt > STALE_MS;
        const next = stale ? "far" : nextState(d, e.prox);
        if (next === e.prox) return;
        if (RANK[next] > RANK[e.prox]) risers.push({ e, id, d, to: next });
        e.prox = next;
        e.setProximity(next);
      });
      updateGroup(me);
      if (!risers.length) return;
      risers.sort((a, b) => a.d - b.d); // hanya yang terdekat
      const r = risers[0];
      const hero = !heroDone && r.to === "meet";
      if (hero) heroDone = true;
      emitProximity({
        id: r.id,
        name: r.e.name,
        avatar: r.e.avatar!,
        d: r.d,
        level: r.to === "meet" ? "meet" : "near",
        hero,
      });
    };

    const upsert = (loc: Loc) => {
      if (!alive || loc.user_id === userId) return;
      if (!loc.sharing) return remove(loc.user_id);

      let e: Entry | undefined = entries.get(loc.user_id);
      if (!e) {
        const m = createMarkerEl("friend");

        m.paint({
          kind: "initial",
          letter: "?",
          background: "bg-[#d9f99d]",
        });

        const popup = new maplibregl.Popup({
          closeButton: false,
          offset: [0, -54],
          anchor: "bottom",
          className: "circlo-popup",
        });

        const marker = new maplibregl.Marker({
          element: m.el,
          anchor: "bottom",
        }).setPopup(popup);

        m.el.addEventListener("click", () => {
          onOpenFriends?.();
        });

        const newEntry: Entry = {
          marker,
          popup,
          paint: m.paint,
          setStale: m.setStale,
          name: "Teman",
          updatedAt: 0,
          setProximity: m.setProximity ?? (() => {}),
          avatar: null,
          ready: false,
          prox: "far",
        };

        entries.set(loc.user_id, newEntry);
        decorate(loc.user_id, newEntry);

        e = newEntry;
      }
      if (!e) return;
      e.updatedAt = new Date(loc.updated_at).getTime();
      e.marker.setLngLat([loc.lng, loc.lat]).addTo(map);
      refreshStyle(e);
      evaluate();
    };

    const sync = async () => {
      const { data } = await supabase
        .from("circle_locations")
        .select("user_id, lat, lng, sharing, updated_at");
      const seen = new Set<string>();
      ((data ?? []) as Loc[]).forEach((l) => {
        if (l.user_id !== userId && l.sharing) seen.add(l.user_id);
        upsert(l);
      });
      entries.forEach((_, id) => {
        if (!seen.has(id)) remove(id);
      });
    };

    sync();

    const channel = supabase
      .channel("circle-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "circle_locations" },
        (p) => {
          if (p.eventType === "DELETE")
            remove((p.old as { user_id: string }).user_id);
          else upsert(p.new as Loc);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "circle_friendships" },
        () => sync(),
      )
      .subscribe();

    const timer = setInterval(() => {
      entries.forEach(refreshStyle);
      sync();
    }, 30000);

    const proxTimer = setInterval(evaluate, 5000);

    return () => {
      alive = false;
      clearInterval(timer);
      clearInterval(proxTimer);
      supabase.removeChannel(channel);
      entries.forEach((e) => e.marker.remove());
      grp.cur?.marker.remove();
      entries.clear();
    };
  }, [map, userId]);

  useEffect(() => {
    if (!focus) return;
    const e = entriesRef.current.get(focus.id);
    if (!e) return;
    map.flyTo({ center: e.marker.getLngLat(), zoom: 16 });
    if (!e.popup.isOpen()) {
      e.marker.togglePopup();
      onOpenFriends?.();
    }
  }, [focus, map]);

  return null;
}
