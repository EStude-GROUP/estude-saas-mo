/**
 * Short, self-dismissing notices ("Đã lưu", "Đã gửi mã"). Rendered by ToastHost.
 * Use a dialog (Alert) instead when the user must read or decide something.
 */
export type ToastKind = "success" | "error" | "info";

export interface ToastMessage {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
  /** Milliseconds before the toast hides itself. */
  duration: number;
}

let listener: ((toast: ToastMessage) => void) | null = null;
let nextId = 1;

export function subscribeToasts(next: (toast: ToastMessage) => void) {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}

function show(
  kind: ToastKind,
  title: string,
  message?: string,
  options?: { duration?: number },
) {
  // Longer text needs longer to read; errors stay a little longer.
  const base = kind === "error" ? 4000 : 3000;
  const duration =
    options?.duration ??
    Math.min(7000, base + Math.max(0, (message?.length ?? 0) - 40) * 30);
  listener?.({ id: nextId++, kind, title, message, duration });
}

export const toast = {
  success: (title: string, message?: string, options?: { duration?: number }) =>
    show("success", title, message, options),
  error: (title: string, message?: string, options?: { duration?: number }) =>
    show("error", title, message, options),
  info: (title: string, message?: string, options?: { duration?: number }) =>
    show("info", title, message, options),
};
