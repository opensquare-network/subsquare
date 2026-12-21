import { afterEach, beforeEach, expect, it, vi } from "vitest";

const fetchMock = vi.fn();
const gateway = "https://gateway.test/ipfs";
const cid = `Qm${"a".repeat(44)}`;
const url = "https://metadata.test/item.json";
const embedded = `https://other.test/ipfs/${cid}/2.json?download=1#item`;
const fallback = `${gateway}/${cid}/2.json`;
const bytes = (text) => new TextEncoder().encode(text);
let resolveMetadataName;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock.mockReset());
  vi.stubEnv("NEXT_PUBLIC_IPFS_GATEWAY", gateway);
  vi.resetModules();
  ({ resolveMetadataName } = await import("./metadata"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("reads inline names and handles invalid data without fetching", async () => {
  const data = bytes(JSON.stringify({ name: "Moon" }));
  expect(await resolveMetadataName(data)).toBe("Moon");
  expect(await resolveMetadataName(undefined)).toBeNull();
  for (const value of ["  ", "{", "{}", "ipfs://invalid"]) {
    expect(await resolveMetadataName(bytes(value))).toBeNull();
  }
  expect(fetchMock).not.toHaveBeenCalled();
});

it.each([
  [url, url],
  [cid, `${gateway}/${cid}`],
  [`ipfs://${cid}/2.json`, fallback],
  [`ipfs://ipfs/${cid}`, `${gateway}/${cid}`],
])("fetches %s from the expected URL", async (text, expected) => {
  fetchMock.mockResolvedValueOnce(Response.json({ name: "Moon" }));
  expect(await resolveMetadataName(bytes(text))).toBe("Moon");
  expect(fetchMock).toHaveBeenCalledWith(expected, expect.anything());
});

it.each([
  [{ name: "Moon" }, "Moon"],
  [{ description: "No name" }, null],
  [{ name: "" }, null],
])("shares the pending request and caches %j", async (json, expected) => {
  const pending = Promise.withResolvers();
  fetchMock.mockReturnValueOnce(pending.promise);
  const first = resolveMetadataName(bytes(url));
  const second = resolveMetadataName(bytes(` ${url} `));
  pending.resolve(Response.json(json));
  expect(await first).toBe(expected);
  expect(await second).toBe(expected);
  expect(await resolveMetadataName(bytes(url))).toBe(expected);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("starts a ninth fetch only after one of the first eight finishes", async () => {
  const requests = Array.from({ length: 9 }, () => Promise.withResolvers());
  for (const request of requests) {
    fetchMock.mockReturnValueOnce(request.promise);
  }
  const names = requests.map((_, i) =>
    resolveMetadataName(bytes(`${url}?${i}`)),
  );
  expect(fetchMock).toHaveBeenCalledTimes(8);
  requests[0].resolve(Response.json({ name: "First" }));
  expect(await names[0]).toBe("First");
  expect(fetchMock).toHaveBeenCalledTimes(9);
  for (const request of requests.slice(1)) {
    request.resolve(Response.json({}));
  }
  await Promise.all(names);
});

it("aborts after 15 seconds and waits one second before retrying", async () => {
  fetchMock
    .mockImplementationOnce((_, { signal }) => {
      return new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason));
      });
    })
    .mockResolvedValueOnce(Response.json({ name: "Moon" }));
  const name = resolveMetadataName(bytes(url));
  const { signal } = fetchMock.mock.calls[0][1];
  await vi.advanceTimersByTimeAsync(14999);
  expect(signal.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(signal.aborted).toBe(true);
  await vi.advanceTimersByTimeAsync(999);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await name).toBe("Moon");
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});

it.each([
  [{ name: "Moon" }, "Moon"],
  [{}, null],
])(
  "caches the configured gateway result %j after the embedded gateway fails",
  async (json, expected) => {
    fetchMock
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json(json));
    const name = resolveMetadataName(bytes(embedded));
    await vi.advanceTimersByTimeAsync(1000);
    expect(await name).toBe(expected);
    expect(await resolveMetadataName(bytes(embedded))).toBe(expected);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      embedded,
      embedded,
      fallback,
    ]);
  },
);

it("allows a fresh lookup after both attempts fail", async () => {
  fetchMock
    .mockResolvedValueOnce(new Response("invalid JSON"))
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(Response.json({ name: "Moon" }));
  const data = bytes(url);
  const first = resolveMetadataName(data);
  await vi.advanceTimersByTimeAsync(500);
  const concurrent = resolveMetadataName(data);
  await vi.advanceTimersByTimeAsync(500);
  expect(await first).toBeNull();
  expect(await concurrent).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(await resolveMetadataName(data)).toBe("Moon");
  expect(await resolveMetadataName(data)).toBe("Moon");
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it("returns null when the fallback also fails and can recover through it later", async () => {
  fetchMock.mockRejectedValue(new Error("offline"));
  const data = bytes(embedded);
  const first = resolveMetadataName(data);
  await vi.advanceTimersByTimeAsync(2000);
  expect(await first).toBeNull();
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    embedded,
    embedded,
    fallback,
    fallback,
  ]);

  fetchMock.mockImplementation(async (url) =>
    url === fallback
      ? Response.json({ name: "Moon" })
      : new Response(null, { status: 503 }),
  );
  const next = resolveMetadataName(data);
  await vi.advanceTimersByTimeAsync(1000);
  expect(await next).toBe("Moon");
});

it("returns null and drops a rejected lookup if request setup fails", async () => {
  const controller = globalThis.AbortController;
  vi.stubGlobal("AbortController", undefined);
  const data = bytes(url);
  expect(await resolveMetadataName(data)).toBeNull();

  vi.stubGlobal("AbortController", controller);
  fetchMock.mockResolvedValueOnce(Response.json({ name: "Moon" }));
  expect(await resolveMetadataName(data)).toBe("Moon");
});
