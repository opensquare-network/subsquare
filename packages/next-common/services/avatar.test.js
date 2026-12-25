import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Deferred } from "next-common/utils/deferred";
import { fetchAvatar, getCachedAvatar, refreshAvatar } from "./avatar";

const reply = (items) => ({ ok: true, json: async () => items });
const flush = () => vi.advanceTimersByTimeAsync(500);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_BACKEND_API_END_POINT", "https://example.test/");
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([
  ["503", async () => ({ ok: false, status: 503 })],
  [
    "network",
    async () => {
      throw new Error("offline");
    },
  ],
  [
    "json",
    async () => ({
      ok: true,
      json: async () => {
        throw new SyntaxError();
      },
    }),
  ],
  ["shape", async () => reply({})],
  ["invalid row", async () => reply([{}])],
])(
  "settles all callers after a %s failure and retries on the next read",
  async (id, fail) => {
    fetch.mockImplementationOnce(fail);
    const other = id + "-other";
    const first = fetchAvatar(id);
    const second = fetchAvatar(other);
    const settled = vi.fn();
    Promise.allSettled([first, second]).then(settled);
    await flush();
    expect(settled).toHaveBeenCalledWith([
      expect.objectContaining({ status: "rejected" }),
      expect.objectContaining({ status: "rejected" }),
    ]);
    expect(fetch).toHaveBeenCalledTimes(1);
    fetch.mockResolvedValueOnce(reply([{ address: id, avatarCid: "new" }]));
    const retry = Promise.all([fetchAvatar(id), fetchAvatar(other)]);
    await flush();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(await retry).toEqual(["new", null]);
    expect(getCachedAvatar(id)).toBe("new");
  },
);

it("deduplicates pending and active reads and caches confirmed missing avatars", async () => {
  const batch = new Deferred();
  fetch.mockReturnValueOnce(batch.promise);
  const result = fetchAvatar("missing");
  expect(fetchAvatar("missing")).toBe(result);
  await flush();
  expect(fetchAvatar("missing")).toBe(result);
  batch.resolve(reply([]));
  expect(await result).toBeNull();
  expect(await fetchAvatar("missing")).toBeNull();
  expect(await fetchAvatar(null)).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("splits batches at the backend limit of 1000 addresses", async () => {
  fetch.mockResolvedValue(reply([]));
  const queries = Array.from({ length: 1001 }, (_, i) =>
    fetchAvatar("user-" + i),
  );
  await flush();
  expect(
    fetch.mock.calls.map(
      ([, options]) => JSON.parse(options.body).addresses.length,
    ),
  ).toEqual([1000, 1]);
  await Promise.all(queries);
});

it("redirects in-flight callers to the refresh even if the old request fails", async () => {
  const old = new Deferred();
  fetch.mockReturnValueOnce(old.promise);
  const first = fetchAvatar("edited");
  await flush();
  const updated = refreshAvatar("edited");
  const second = fetchAvatar("edited");
  const alsoUpdated = refreshAvatar("edited");
  old.reject(new Error("offline"));
  fetch.mockResolvedValueOnce(
    reply([{ address: "edited", avatarCid: "fresh" }]),
  );
  await flush();
  expect(await Promise.all([first, second])).toEqual(["fresh", "fresh"]);
  await Promise.all([updated, alsoUpdated]);
  expect(fetch).toHaveBeenCalledTimes(2);
});
