/**
 * Class chat client for the Go backend. The wire protocol is plain JSON over
 * WebSocket at `<api>/class-chat/ws` (not socket.io): the access token goes in
 * the first frame, commands carry an id that the server acknowledges.
 * Mirrors estude-saas-frontend/lib/go-chat-socket.ts.
 */
import { webProdUrl } from "@/config/web-prod-proxy";

export interface ChatSocket {
  readonly connected: boolean;
  timeout(ms: number): ChatSocket;
  on<T>(event: string, callback: (value: T) => void): ChatSocket;
  emit<T>(
    event: string,
    payload: unknown,
    ack?: (error: Error | null, result: T) => void,
  ): ChatSocket;
  connect(): ChatSocket;
  disconnect(): ChatSocket;
}

type Listener = (value?: unknown) => void;
type Ack = (error: Error | null, result?: unknown) => void;

/** `https://host/api/v1` → `wss://host/api/v1/class-chat/ws`, plus the Origin the server checks. */
export function chatSocketEndpoint(apiUrl: string) {
  const base = new URL(webProdUrl(`${apiUrl.replace(/\/$/, "")}/class-chat/ws`));
  const origin = `${base.protocol}//${base.host}`;
  base.protocol = base.protocol === "https:" ? "wss:" : "ws:";
  return { url: base.toString(), origin };
}

let sequence = 0;
const nextId = () => `${Date.now().toString(36)}-${(++sequence).toString(36)}`;

export function createGoChatSocket(apiUrl: string, token: string): ChatSocket {
  let ws: WebSocket | undefined;
  let stopped = true;
  let generation = 0;
  let connected = false;
  let wait = 15_000;
  let attempts = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  const listeners = new Map<string, Set<Listener>>();
  const pending = new Map<
    string,
    { ack: Ack; timer: ReturnType<typeof setTimeout> }
  >();
  const dispatch = (event: string, value?: unknown) =>
    listeners.get(event)?.forEach((fn) => fn(value));
  const settle = () => {
    for (const { ack, timer } of pending.values()) {
      clearTimeout(timer);
      ack(new Error("Kết nối bị gián đoạn"));
    }
    pending.clear();
  };

  const socket = {
    get connected() {
      return connected;
    },
    timeout(ms: number) {
      wait = ms;
      return socket;
    },
    on(event: string, callback: Listener) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(callback);
      return socket;
    },
    emit(event: string, payload: unknown, ack?: Ack) {
      if (!connected || ws?.readyState !== WebSocket.OPEN) {
        ack?.(new Error("Kênh chat đang mất kết nối"));
        return socket;
      }
      const id = nextId();
      if (ack)
        pending.set(id, {
          ack,
          timer: setTimeout(() => {
            pending.delete(id);
            ack(new Error("Chưa nhận được xác nhận từ máy chủ"));
          }, wait),
        });
      ws.send(JSON.stringify({ id, event, payload }));
      return socket;
    },
    connect() {
      if (connected || (ws && ws.readyState <= WebSocket.OPEN)) return socket;
      stopped = false;
      clearTimeout(retry);
      const version = ++generation;
      const { url, origin } = chatSocketEndpoint(apiUrl);
      // React Native sends no Origin by default; the server requires one matching its host.
      const WebSocketWithHeaders = WebSocket as unknown as new (
        url: string,
        protocols: string[] | undefined,
        options: { headers: Record<string, string> },
      ) => WebSocket;
      const current = new WebSocketWithHeaders(url, undefined, {
        headers: { Origin: origin },
      });
      ws = current;
      current.onopen = () => {
        if (version === generation)
          current.send(JSON.stringify({ event: "auth", token }));
      };
      current.onmessage = ({ data }) => {
        if (version !== generation) return;
        let frame: { event: string; id?: string; payload?: unknown };
        try {
          frame = JSON.parse(String(data));
        } catch {
          current.close();
          return;
        }
        if (frame.event === "connect") {
          connected = true;
          attempts = 0;
          clearInterval(heartbeat);
          heartbeat = setInterval(() => socket.emit("ping", {}), 25_000);
          dispatch("connect");
        } else if (frame.event === "ack" && frame.id) {
          const request = pending.get(frame.id);
          if (request) {
            pending.delete(frame.id);
            clearTimeout(request.timer);
            request.ack(null, frame.payload);
          }
        } else if (frame.event === "connect_error") {
          const payload = frame.payload as { message?: string; code?: string };
          dispatch(
            "connect_error",
            Object.assign(
              new Error(payload?.message ?? "Không thể kết nối trò chuyện"),
              { data: payload },
            ),
          );
        } else dispatch(frame.event, frame.payload);
      };
      current.onerror = () => {
        if (version === generation && !connected)
          dispatch("connect_error", new Error("Không thể kết nối trò chuyện"));
      };
      current.onclose = () => {
        if (version !== generation) return;
        connected = false;
        ws = undefined;
        clearInterval(heartbeat);
        settle();
        dispatch("disconnect", "transport close");
        if (!stopped)
          retry = setTimeout(
            () => socket.connect(),
            Math.min(10_000, 500 * 2 ** attempts++),
          );
      };
      return socket;
    },
    disconnect() {
      stopped = true;
      ++generation;
      clearTimeout(retry);
      clearInterval(heartbeat);
      const wasConnected = connected;
      connected = false;
      ws?.close();
      ws = undefined;
      settle();
      if (wasConnected) dispatch("disconnect", "io client disconnect");
      return socket;
    },
  };
  return socket as unknown as ChatSocket;
}
