import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRealtimeNotifications } from "@/features/notifications/use-realtime-notifications";
import { readNotifications } from "@/features/notifications/queries";

const db = vi.hoisted(() => ({
  realtime: { setAuth: vi.fn<() => Promise<void>>() },
  channel: vi.fn(),
  removeChannel: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({ createSupabaseBrowserClient: () => db }));
vi.mock("@/features/notifications/actions", () => ({}));
vi.mock("@/features/notifications/queries", () => ({
  readNotifications: vi.fn(), NOTIFICATION_PAGE_SIZE: 6,
}));

const initial = { items: [], unread: 0, total: 0 };
const read = vi.mocked(readNotifications);
const mount = () => renderHook(() => useRealtimeNotifications({ userId: "buyer", initial }));
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe("notification delivery", () => {
  let change: () => void;
  let system: (payload: { status: string }) => void;
  let state: (value: string) => void;
  const channel = { on: vi.fn(), subscribe: vi.fn() };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    read.mockResolvedValue(initial);
    db.realtime.setAuth.mockResolvedValue();
    db.channel.mockReturnValue(channel);
    channel.on.mockImplementation((event, _, handler) => {
      if (event === "postgres_changes") change = handler;
      if (event === "system") system = handler;
      return channel;
    });
    channel.subscribe.mockImplementation(handler => { state = handler; });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("waits for auth before joining and refreshes once per burst on the current filter", async () => {
    const auth = Promise.withResolvers<void>();
    db.realtime.setAuth.mockReturnValueOnce(auth.promise);
    const { result, unmount } = mount();
    await tick(100);
    expect(db.channel).not.toHaveBeenCalled();
    auth.resolve();
    await tick(0);
    expect(db.channel).toHaveBeenCalledWith("notifications:buyer", {
      config: { postgres_changes_options: expect.objectContaining({ wait: true }) },
    });
    expect(channel.on).toHaveBeenCalledWith("postgres_changes", {
      schema: "public", table: "notifications", event: "*", filter: "recipient_id=eq.buyer",
    }, expect.any(Function));
    state("SUBSCRIBED");
    await tick(100);
    act(() => result.current.selectPage(0, true));
    await tick(10);
    expect(db.channel).toHaveBeenCalledTimes(1);
    read.mockClear().mockResolvedValue({ ...initial, unread: 1 });
    change();
    change();
    await tick(100);
    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith(db, "buyer", true, 0);
    expect(result.current.data?.unread).toBe(1);
    unmount();
    expect(db.removeChannel).toHaveBeenCalledWith(channel);
    change();
    await tick(6000);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("polls after a database error even on a joined socket, then catches up on reconnect", async () => {
    mount();
    await tick(10);
    state("SUBSCRIBED");
    await tick(100);
    read.mockClear();
    await tick(5000);
    expect(read).not.toHaveBeenCalled();
    system({ status: "error" });
    await tick(5000);
    expect(read).toHaveBeenCalledTimes(1);
    state("SUBSCRIBED");
    await tick(5500);
    expect(read).toHaveBeenCalledTimes(2);
    state("CHANNEL_ERROR");
    await tick(5000);
    expect(read).toHaveBeenCalledTimes(3);
    document.dispatchEvent(new Event("visibilitychange"));
    await tick(100);
    expect(read).toHaveBeenCalledTimes(4);
  });

  it("does not subscribe if unmounted during authentication", async () => {
    const { unmount } = mount();
    unmount();
    await tick(6000);
    expect(db.channel).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
  });
});
