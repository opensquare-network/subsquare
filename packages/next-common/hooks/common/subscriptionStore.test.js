import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createSubscriptionStore } from "./subscriptionStore";

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it.each(["throw", "reject"])(
  "ignores callbacks after a failed start (%s)",
  async (mode) => {
    const error = new Error("offline");
    const start = vi.fn((publish) => {
      publish("early");
      if (mode === "throw") throw error;
      return Promise.reject(error);
    });
    const store = createSubscriptionStore({}, "a", start);
    const notify = vi.fn();
    const leave = store.subscribe(notify);
    await Promise.resolve();
    const failed = store.getSnapshot();
    expect(failed).toEqual({ loading: false, result: undefined, error });
    notify.mockClear();
    start.mock.calls[0][0]("late");
    expect(store.getSnapshot()).toBe(failed);
    expect(notify).not.toHaveBeenCalled();
    leave();
  },
);

it("reuses a pending start on same-turn remount and releases its late handle once", async () => {
  const pending = Promise.withResolvers();
  const start = vi.fn().mockReturnValueOnce(pending.promise);
  const store = createSubscriptionStore({}, "a", start);
  const stop = vi.fn();
  const listener = vi.fn();
  expect(store.getSnapshot().loading).toBe(true);
  expect(start).not.toHaveBeenCalled();
  const leave = store.subscribe(listener);
  leave();
  const leaveAgain = store.subscribe(listener);
  leave();
  vi.runOnlyPendingTimers();
  expect(start).toHaveBeenCalledOnce();
  start.mock.calls[0][0]("current");
  expect(store.getSnapshot().result).toBe("current");
  leaveAgain();
  vi.runOnlyPendingTimers();
  const leaveNew = store.subscribe(listener);
  start.mock.calls[1][0]("new");
  pending.resolve(stop);
  await pending.promise;
  start.mock.calls[0][0]("late");
  expect(stop).toHaveBeenCalledOnce();
  expect(store.getSnapshot().result).toBe("new");
  leaveNew();
});

it("handles a rejected unsubscribe without affecting the next visit", async () => {
  const error = new Error("disconnected");
  const stop = vi.fn().mockRejectedValue(error);
  const start = vi.fn().mockReturnValueOnce(stop);
  const store = createSubscriptionStore({}, "a", start);
  const leave = store.subscribe(vi.fn());
  await Promise.resolve();
  leave();
  leave();
  await vi.runOnlyPendingTimersAsync();
  expect(stop).toHaveBeenCalledOnce();
  expect(console.error).toHaveBeenCalledWith("Failed to unsubscribe", error);
  const leaveNew = store.subscribe(vi.fn());
  expect(start).toHaveBeenCalledTimes(2);
  leaveNew();
});
