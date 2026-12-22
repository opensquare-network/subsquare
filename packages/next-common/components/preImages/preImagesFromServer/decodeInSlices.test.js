import { afterEach, expect, it, vi } from "vitest";
import { decodeInSlices } from "./decodeInSlices";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("yields at 8 ms and resets the time budget before decoding the next item", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  let elapsed = 0;
  vi.spyOn(performance, "now").mockImplementation(() => elapsed);
  const events = [];
  const schedule = globalThis.setTimeout;
  vi.spyOn(globalThis, "setTimeout").mockImplementation((resume, delay) =>
    schedule(() => {
      events.push("resume");
      resume();
    }, delay),
  );
  const result = decodeInSlices([3, 5, 7, 2, 1], async (cost) => {
    events.push(cost);
    elapsed += cost;
    return elapsed;
  });
  await vi.runAllTimersAsync();
  expect(await result).toEqual([3, 8, 15, 17, 18]);
  expect(events).toEqual([3, 5, "resume", 7, 2, "resume", 1]);
  expect(setTimeout.mock.calls.map(([, delay]) => delay)).toEqual([0, 0]);
  expect(vi.getTimerCount()).toBe(0);
});

it("waits for each decode and propagates failures without starting later items", async () => {
  const pending = Promise.withResolvers();
  const decode = vi.fn().mockReturnValueOnce(pending.promise);
  const result = decodeInSlices([1, 2], decode);
  expect(decode).toHaveBeenCalledExactlyOnceWith(1);
  pending.reject(new Error("decode failed"));
  await expect(result).rejects.toThrow("decode failed");
  expect(decode).toHaveBeenCalledOnce();
});
