export type ToastEvent =
  | { type: "ping"; text: string; ok: boolean }
  | {
      type: "undo";
      text: string;
      ms?: number;
      onUndo: () => void;
      onCommit: () => void | Promise<void>;
    };

type Listener = (e: ToastEvent) => void;
const listeners = new Set<Listener>();

export const subscribeToast = (fn: Listener) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

const emit = (e: ToastEvent) => listeners.forEach((l) => l(e));

export const toastPing = (text: string, ok = true) =>
  emit({ type: "ping", text, ok });

export const toastUndo = (
  o: Omit<Extract<ToastEvent, { type: "undo" }>, "type">,
) => emit({ type: "undo", ...o });
