"use client";
import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import { createClient } from "@/lib/supabase/client";
import { resolveAvatar, type ProfileAvatarRow } from "@/lib/avatar";
import { createChip, createMarkerEl } from "@/lib/markerEl";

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
};

const STALE_MS = 2 * 60 * 1000;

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
}: {
  map: maplibregl.Map;
  userId: string;
  focus: { id: string; n: number } | null;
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
      e.paint(resolveAvatar(p));
      refreshStyle(e);
    };

    const remove = (id: string) => {
      entries.get(id)?.marker.remove();
      entries.delete(id);
    };

    const upsert = (loc: Loc) => {
      if (!alive || loc.user_id === userId) return;
      if (!loc.sharing) return remove(loc.user_id);

      let e = entries.get(loc.user_id);
      if (!e) {
        const m = createMarkerEl("friend");
        m.paint({ kind: "initial", letter: "?", background: "bg-[#d9f99d]" });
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
        e = {
          marker,
          popup,
          paint: m.paint,
          setStale: m.setStale,
          name: "Teman",
          updatedAt: 0,
        };
        entries.set(loc.user_id, e);
        decorate(loc.user_id, e);
      }
      e.updatedAt = new Date(loc.updated_at).getTime();
      e.marker.setLngLat([loc.lng, loc.lat]).addTo(map);
      refreshStyle(e);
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

    return () => {
      alive = false;
      clearInterval(timer);
      supabase.removeChannel(channel);
      entries.forEach((e) => e.marker.remove());
      entries.clear();
    };
  }, [map, userId]);

  useEffect(() => {
    if (!focus) return;
    const e = entriesRef.current.get(focus.id);
    if (!e) return;
    map.flyTo({ center: e.marker.getLngLat(), zoom: 16 });
    if (!e.popup.isOpen()) e.marker.togglePopup();
  }, [focus, map]);

  return null;
}
