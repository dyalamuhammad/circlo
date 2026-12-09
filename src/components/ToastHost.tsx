"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleCheck, Info, Undo2 } from "lucide-react";
import { subscribeToast } from "@/lib/toast";

type Pending = {
  onUndo: () => void;
  onCommit: () => void | Promise<void>;
  timer: ReturnType<typeof setTimeout>;
};

export default function ToastHost() {
  const [ping, setPing] = useState<{ text: string; ok: boolean } | null>(null);
  const [pingOn, setPingOn] = useState(false);
  const [undo, setUndo] = useState<{
    text: string;
    ms: number;
    id: number;
  } | null>(null);
  const [undoOn, setUndoOn] = useState(false);
  const pingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const pending = useRef<Pending | null>(null);

  const commitPending = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    clearTimeout(p.timer);
    pending.current = null;
    void p.onCommit();
  }, []);

  useEffect(() => {
    const off = subscribeToast((e) => {
      if (e.type === "ping") {
        setPing({ text: e.text, ok: e.ok });
        setPingOn(true);
        clearTimeout(pingTimer.current);
        pingTimer.current = setTimeout(
          () => setPingOn(false),
          e.ok ? 2200 : 3200,
        );
        return;
      }
      commitPending(); // undo sebelumnya yang masih menunggu langsung dieksekusi
      const ms = e.ms ?? 5000;
      const timer = setTimeout(() => {
        pending.current = null;
        setUndoOn(false);
        void e.onCommit();
      }, ms);
      pending.current = { onUndo: e.onUndo, onCommit: e.onCommit, timer };
      setUndo({ text: e.text, ms, id: Date.now() });
      setUndoOn(true);
    });
    return () => {
      off();
      clearTimeout(pingTimer.current);
      commitPending();
    };
  }, [commitPending]);

  const doUndo = () => {
    const p = pending.current;
    if (!p) return;
    clearTimeout(p.timer);
    pending.current = null;
    setUndoOn(false);
    p.onUndo();
  };

  return (
    <>
      <div
        role="status"
        aria-live="polite"
        className={`glass-bar pointer-events-none fixed left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-bold text-[#1a2e05] dark:text-white transition duration-300 ${
          undoOn
            ? "top-[calc(5.5rem+env(safe-area-inset-top,0px))]"
            : "top-[calc(1rem+env(safe-area-inset-top,0px))]"
        } ${pingOn ? "translate-y-0 opacity-100" : "-translate-y-[220%] opacity-0"}`}
      >
        {ping?.ok ? <CircleCheck size={16} /> : <Info size={16} />}
        {ping?.text}
      </div>

      <div
        role="status"
        aria-live="polite"
        className={`glass-bar fixed left-1/2 top-[calc(1rem+env(safe-area-inset-top,0px))] z-[55] w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 overflow-hidden rounded-2xl text-[#1a2e05] dark:text-white transition duration-300 ${
          undoOn
            ? "translate-y-0 opacity-100"
            : "pointer-events-none -translate-y-[160%] opacity-0"
        }`}
      >
        <div className="flex items-center justify-between gap-3 p-3.5 pl-4">
          <span className="truncate text-sm font-bold">{undo?.text}</span>
          <button
            onClick={doUndo}
            className="btn-solid flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
          >
            <Undo2 size={15} />
            Urungkan
          </button>
        </div>
        {undo && (
          <div
            key={undo.id}
            className="toast-life"
            style={{ animationDuration: `${undo.ms}ms` }}
          />
        )}
      </div>
    </>
  );
}
