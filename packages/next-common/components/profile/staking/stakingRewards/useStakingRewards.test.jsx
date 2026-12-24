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
    assethubMigration: { graphqlApiSubDomain: "hub" },
  }),
}));

let root, current, pages;

function Probe({ page }) {
  current = useStakingRewards("alice", page - 1);
  return null;
}

function show(page) {
  act(() => root.render(<Probe page={page} />));
}

async function finish(page, total) {
  await act(async () => {
    pages[page].resolve({ stakingRewards: { items: [{ era: page }], total } });
  });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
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
  expect(current).toEqual({ list: [{ era: 3 }], total: 82, loading: false });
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
  expect(current).toEqual({ list: [{ era: 3 }], total: 82, loading: false });
});
