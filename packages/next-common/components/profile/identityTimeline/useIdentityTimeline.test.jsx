// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useIdentityTimeline, {
  sortIdentityTimeline,
} from "./useIdentityTimeline";

const API_URL = "https://polkadot-identity-api.statescan.io/graphql";

let root;
let current;

function Probe({ address, apiUrl = API_URL }) {
  current = useIdentityTimeline(address, apiUrl);
  return null;
}

async function show(address, apiUrl) {
  await act(async () =>
    root.render(<Probe address={address} apiUrl={apiUrl} />),
  );
}

async function flush() {
  await act(async () => {});
}

function deferred() {
  return Promise.withResolvers();
}

function jsonResponse(data) {
  return { ok: true, statusText: "OK", json: async () => data };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("sorts timeline entries into a new array", () => {
  const input = [
    { name: "second", indexer: { blockTime: 20 } },
    { name: "first", indexer: { blockTime: 10 } },
  ];
  const sorted = sortIdentityTimeline(input);
  expect(sorted.map((item) => item.name)).toEqual(["first", "second"]);
  expect(input.map((item) => item.name)).toEqual(["second", "first"]);
  expect(sortIdentityTimeline(null)).toEqual([]);
  expect(sortIdentityTimeline({})).toEqual([]);
});

it("loads and sorts the identity timeline for the current address", async () => {
  const fetchMock = vi.fn().mockResolvedValue(
    jsonResponse({
      data: {
        identityTimeline: [
          { name: "newer", indexer: { blockTime: 20 } },
          { name: "older", indexer: { blockTime: 10 } },
        ],
      },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);

  await show("addr-a");
  await flush();

  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe(API_URL);
  expect(options.method).toBe("POST");
  expect(options.signal).toBeInstanceOf(AbortSignal);
  expect(JSON.parse(options.body).variables).toEqual({ account: "addr-a" });
  expect(current.loading).toBe(false);
  expect(current.error).toBeNull();
  expect(current.timeline.map((item) => item.name)).toEqual(["older", "newer"]);
});

it("clears stale timeline data immediately and ignores late responses on address change", async () => {
  const first = deferred();
  const second = deferred();
  const fetchMock = vi.fn((_url, options) =>
    JSON.parse(options.body).variables.account === "addr-a"
      ? first.promise
      : second.promise,
  );
  vi.stubGlobal("fetch", fetchMock);

  await show("addr-a");
  await show("addr-b");

  expect(current.loading).toBe(true);
  expect(current.timeline).toBeNull();
  expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);

  second.resolve(
    jsonResponse({
      data: { identityTimeline: [{ name: "b", indexer: { blockTime: 2 } }] },
    }),
  );
  await flush();
  expect(current.timeline.map((item) => item.name)).toEqual(["b"]);

  first.resolve(
    jsonResponse({
      data: { identityTimeline: [{ name: "a", indexer: { blockTime: 1 } }] },
    }),
  );
  await flush();
  expect(current.timeline.map((item) => item.name)).toEqual(["b"]);
});

it("shows an empty timeline after a failed request instead of loading forever", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: false, statusText: "Bad Gateway" }),
  );

  await show("addr-a");
  await flush();

  expect(current.loading).toBe(false);
  expect(current.timeline).toEqual([]);
  expect(current.error?.message).toBe("Bad Gateway");
});

it("does not request without an address", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);

  await show(null);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(current.loading).toBe(false);
  expect(current.timeline).toEqual([]);
});
