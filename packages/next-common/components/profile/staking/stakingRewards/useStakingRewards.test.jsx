// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { request } from "graphql-request";
import useStakingRewards from "./useStakingRewards";

vi.mock("graphql-request", () => ({ gql: String.raw, request: vi.fn() }));
vi.mock("next-common/utils/constants", () => ({ defaultPageSize: 25 }));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({
    graphqlApiSubDomain: "relay",
    assethubMigration: { graphqlApiSubDomain: domain },
  }),
}));

let root, current, pages, domain;

function Probe({ page, address, pageSize }) {
  current = useStakingRewards(address, page - 1, pageSize);
  return null;
}

function show(page, address = "alice", pageSize) {
  act(() =>
    root.render(<Probe page={page} address={address} pageSize={pageSize} />),
  );
}

async function finish(page, total) {
  await act(async () => {
    pages[page].resolve({ stakingRewards: { items: [{ era: page }], total } });
  });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  domain = "hub";
  root = createRoot(document.createElement("div"));
  pages = {};
  request.mockReset().mockImplementation((url, query, { limit, offset }) => {
    const pending = Promise.withResolvers();
    pages[1 + offset / limit] = pending;
    return pending.promise;
  });
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("keeps page three and its total when page two arrives last", async () => {
  show(1);
  await finish(1, 80);
  show(2);
  show(3);
  expect(request).toHaveBeenCalledTimes(3);
  expect(request).toHaveBeenLastCalledWith(
    "https://hub.statescan.io/graphql",
    expect.stringContaining("GetAccountStakingRewards"),
    { address: "alice", limit: 25, offset: 50 },
  );
  await finish(3, 82);
  await finish(2, 81);
  expect(current).toMatchObject({
    list: [{ era: 3 }],
    total: 82,
    loading: false,
  });
});

it("does not stop the current loading indicator when an earlier page finishes", async () => {
  show(1);
  await finish(1, 80);
  show(2);
  show(3);
  await finish(2, 81);
  expect(current.loading).toBe(true);
  expect(current.total).toBe(80);
  await finish(3, 82);
  expect(current).toMatchObject({
    list: [{ era: 3 }],
    total: 82,
    loading: false,
  });
});

it.each(["address", "domain"])(
  "clears rows and total when the %s changes and the new request fails",
  async (change) => {
    show(1);
    await finish(1, 80);
    if (change === "domain") domain = undefined;
    show(1, change === "address" ? "bob" : "alice");
    expect(current).toMatchObject({ list: [], total: null, loading: true });
    const error = new Error("503");
    await act(async () => pages[1].reject(error));
    expect(current).toMatchObject({
      list: [],
      total: null,
      loading: false,
      error,
    });
  },
);

it("clears a disabled request and fetches again when the address returns", async () => {
  show(1);
  await finish(1, 80);
  show(1, null);
  expect(request).toHaveBeenCalledTimes(1);
  expect(current).toMatchObject({ list: [], total: null, loading: false });
  show(1);
  expect(request).toHaveBeenCalledTimes(2);
  expect(current).toMatchObject({ list: [], total: null, loading: true });
  await finish(1, 81);
  expect(current.total).toBe(81);
});

it("keeps only the total when changing page size and retries with the new offset", async () => {
  show(2);
  await finish(2, 80);
  show(2, "alice", 10);
  expect(current).toMatchObject({ list: [], total: 80, loading: true });
  const error = new Error("503");
  await act(async () => pages[2].reject(error));
  expect(current).toMatchObject({ list: [], total: 80, loading: false, error });
  act(() => current.retry());
  expect(current).toMatchObject({
    list: [],
    total: 80,
    loading: true,
    error: null,
  });
  expect(request).toHaveBeenLastCalledWith(
    "https://hub.statescan.io/graphql",
    expect.stringContaining("GetAccountStakingRewards"),
    { address: "alice", limit: 10, offset: 10 },
  );
  await finish(2, 81);
  expect(current).toMatchObject({
    list: [{ era: 2 }],
    total: 81,
    loading: false,
    error: null,
  });
});

it("ignores a late failure after returning to the same page", async () => {
  show(1);
  const first = pages[1];
  show(2);
  show(1);
  await finish(1, 80);
  await act(async () => first.reject(new Error("503")));
  expect(current).toMatchObject({
    list: [{ era: 1 }],
    total: 80,
    loading: false,
  });
  expect(current.error).toBeFalsy();
});
