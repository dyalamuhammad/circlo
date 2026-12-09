"use client";
import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Trash2 } from "lucide-react";

const THRESH = 96;

type Props = {
  children: ReactNode;
  label: string;
  leaving: boolean;
  canActivate: boolean;
  onActivate: () => void;
  onDelete: () => void;
  prox?: "far" | "near" | "meet";
};

export default function SwipeRow({
  children,
  label,
  leaving,
  canActivate,
  onActivate,
  onDelete,
  prox = "far",
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x0: number; dx: number; on: boolean } | null>(null);
  const moved = useRef(false);

  const reset = useCallback(() => {
    const row = rowRef.current;
    const wrap = wrapRef.current;
    if (row) {
      row.classList.remove("is-dragging");
      row.style.transform = "";
    }
    if (wrap) {
      wrap.style.setProperty("--p", "0");
      wrap.style.setProperty("--w", "0px");
    }
  }, []);

  // dibatalkan lewat "Urungkan": kartu kembali ke posisi semula
  useEffect(() => {
    if (!leaving) reset();
  }, [leaving, reset]);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (leaving || (e.target as HTMLElement).closest("button")) return;
    drag.current = { x0: e.clientX, dx: 0, on: false };
    moved.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const row = rowRef.current;
    const wrap = wrapRef.current;
    if (!d || !row || !wrap) return;
    const dx = e.clientX - d.x0;
    if (!d.on && Math.abs(dx) < 6) return;
    d.on = true;
    d.dx = dx;
    moved.current = true;
    row.classList.add("is-dragging");
    wrap.dataset.dir = dx < 0 ? "l" : "r";
    wrap.style.setProperty("--w", `${Math.abs(dx)}px`);
    wrap.style.setProperty("--p", String(Math.min(1, Math.abs(dx) / THRESH)));
    row.style.transform = `translateX(${dx}px)`;
  };

  const end = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.on) return;
    rowRef.current?.classList.remove("is-dragging");
    if (Math.abs(d.dx) >= THRESH) onDelete();
    else reset();
  };

  const click = () => {
    if (moved.current) {
      moved.current = false; // klik setelah menggeser diabaikan
      return;
    }
    if (canActivate) onActivate();
  };

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || leaving) return;
    if (e.key === "Enter" && canActivate) onActivate();
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      onDelete();
    }
  };

  return (
    <div
      ref={wrapRef}
      data-dir="l"
      data-prox={prox}
      className={`swipe-wrap${leaving ? " is-leaving" : ""}`}
    >
      <div className="swipe-under" aria-hidden="true">
        <span className="flex items-center gap-1.5 text-xs font-bold">
          <Trash2 size={15} />
          Hapus
        </span>
      </div>
      <div
        ref={rowRef}
        role="button"
        tabIndex={0}
        aria-label={`${label}. Geser atau tekan Delete untuk menghapus`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onClick={click}
        onKeyDown={key}
        className={`swipe-row glass-row flex min-h-[88px] items-center gap-3 rounded-2xl p-3${
          canActivate ? " cursor-pointer" : ""
        }`}
      >
        {children}
      </div>
    </div>
  );
}
