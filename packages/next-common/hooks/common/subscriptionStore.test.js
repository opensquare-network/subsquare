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

it("distinguishes a rejection without a reason from an empty result", async () => {
  const store = createSubscriptionStore({}, "a", () => Promise.reject());
  const leave = store.subscribe(vi.fn());
  await Promise.resolve();
  expect(store.getSnapshot().error).toBeInstanceOf(Error);
  leave();
});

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

it("shares one retry per snapshot across readers, including repeated failures", async () => {
  const api = {};
  const error = new Error("offline");
  const stop = vi.fn();
  const start = vi
    .fn()
    .mockRejectedValueOnce(error)
    .mockRejectedValueOnce(error)
    .mockReturnValue(stop);
  const a = createSubscriptionStore(api, "a", start);
  const b = createSubscriptionStore(api, "a", start);
  const first = vi.fn();
  const second = vi.fn();
  const leaveA = a.subscribe(first);
  await Promise.resolve();
  const failed = a.getSnapshot();
  const leaveB = b.subscribe(second);
  expect(b.getSnapshot()).toBe(failed);
  expect(start).toHaveBeenCalledOnce();
  first.mockClear();
  b.retry(failed);
  a.retry(failed);
  a.retry(a.getSnapshot());
  expect(first).toHaveBeenCalledOnce();
  expect(second).toHaveBeenCalledOnce();
  expect(a.getSnapshot().loading).toBe(true);
  await Promise.resolve();
  const nextFailure = b.getSnapshot();
  expect(nextFailure.error).toBe(error);
  a.retry(failed);
  expect(start).toHaveBeenCalledTimes(2);
  a.retry(nextFailure);
  await Promise.resolve();
  start.mock.calls[0][0]("late");
  expect(b.getSnapshot().loading).toBe(true);
  start.mock.calls[2][0]("recovered");
  const recovered = b.getSnapshot();
  expect(recovered.result).toBe("recovered");
  start.mock.calls[1][0]("late");
  start.mock.calls[2][0]("recovered");
  expect(a.getSnapshot()).toBe(recovered);
  leaveA();
  vi.runOnlyPendingTimers();
  expect(stop).not.toHaveBeenCalled();
  leaveB();
  b.retry(recovered);
  vi.runOnlyPendingTimers();
  expect(stop).toHaveBeenCalledOnce();
  expect(start).toHaveBeenCalledTimes(3);
});

it("discards a late handle when a reader retries an unusable value", async () => {
  const pending = Promise.withResolvers();
  const stop = vi.fn();
  const start = vi.fn().mockReturnValueOnce(pending.promise);
  const store = createSubscriptionStore({}, "a", start);
  const leave = store.subscribe(vi.fn());
  start.mock.calls[0][0](undefined);
  const invalid = store.getSnapshot();
  store.retry(invalid);
  start.mock.calls[1][0]("valid");
  pending.resolve(stop);
  await pending.promise;
  expect(stop).toHaveBeenCalledOnce();
  start.mock.calls[0][0]("late");
  store.retry(invalid);
  expect(store.getSnapshot().result).toBe("valid");
  expect(start).toHaveBeenCalledTimes(2);
  leave();
});
