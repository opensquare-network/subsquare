// @vitest-environment jsdom
import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import referendaVotes from "next-common/store/reducers/referenda/votes";
import {
  useFetchVotesFromServer,
  useUpdateVotesFromServer,
} from "./useVotesFromServer";

let root, container, store, finished, graphql, retry, update;
const query = vi.fn();
vi.mock("next-common/utils/constants", () => ({
  CHAIN: "polkadot",
  defaultBlockTime: 6000,
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/gov2/votes/fetch", () => ({ default: vi.fn() }));
vi.mock(
  "next-common/context/post/referenda/useReferendumVotingFinishHeight",
  () => ({ default: () => finished }),
);
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ blockTime: 100, subsquareGraphql: { domain: "test" } }),
}));
vi.mock("next-common/utils/env/referendaVotes", () => ({
  hasReferendaVotesGraphQL: () => graphql,
}));
vi.mock("next-common/utils", () => ({
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}));
vi.mock("@apollo/client", () => ({
  gql: String.raw,
  ApolloClient: class {
    query = query;
  },
  InMemoryCache: class {},
}));

const first = [{ votes: "1" }];
const second = [{ votes: "2" }];
const state = () => store.getState().referendaVotes;

function Sidebar({ index }) {
  const { fetch, failed } = useFetchVotesFromServer(index);
  retry = fetch;
  useEffect(() => {
    fetch();
  }, [fetch]);
  return failed ? "failed" : null;
}

function Popup({ index }) {
  ({ update } = useUpdateVotesFromServer(index));
  return null;
}

async function show(index, { both = true, popup = false } = {}) {
  await act(async () =>
    root.render(
      <Provider store={store}>
        {both && <Sidebar index={index} />}
        <Sidebar index={index} />
        {popup && <Popup index={index} />}
      </Provider>,
    ),
  );
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  finished = undefined;
  graphql = false;
  container = document.createElement("div");
  root = createRoot(container);
  store = configureStore({ reducer: { referendaVotes } });
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("shares one read across both sidebars even if the first unmounts", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValue(pending.promise);
  await show(0);
  await show(0, { both: false });
  await act(async () => pending.resolve({ result: first }));
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  expect(state()).toMatchObject({ allVotes: first, loading: false });
});

it("distinguishes failure from an empty result and recovers both sidebars on retry", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  backendApi.fetch.mockResolvedValue({ error: { message: "offline" } });
  await show(1);
  expect(state()).toMatchObject({ allVotes: null, loading: false });
  expect(container.textContent).toBe("failedfailed");
  backendApi.fetch.mockResolvedValue({ result: [] });
  await act(async () => {
    await retry();
  });
  expect(state().allVotes).toEqual([]);
  expect(container.textContent).toBe("");
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
});

it.each([
  { data: { referendaVotes: null } },
  { data: { referendaVotes: [] }, errors: [{ message: "offline" }] },
])(
  "rejects incomplete GraphQL data and switches to the backend at completion (%j)",
  async (response) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    graphql = true;
    query.mockResolvedValue(response);
    await show(1);
    expect(state().allVotes).toBeNull();
    expect(container.textContent).toBe("failedfailed");
    finished = 100;
    backendApi.fetch.mockResolvedValue({ result: second });
    await show(1);
    expect(query).toHaveBeenCalledOnce();
    expect(backendApi.fetch).toHaveBeenCalledOnce();
    expect(state().allVotes).toEqual(second);
    expect(container.textContent).toBe("");
  },
);

it("ignores a late response for the previous referendum", async () => {
  const late = Promise.withResolvers();
  backendApi.fetch.mockImplementation((path) =>
    path.includes("/1/") ? late.promise : { result: second },
  );
  await show(1);
  await show(2);
  await act(async () => late.resolve({ result: first }));
  expect(state().allVotes).toEqual(second);
});

it("clears previous votes on navigation and ignores stale failures during a new read", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const stale = Promise.withResolvers();
  const current = Promise.withResolvers();
  backendApi.fetch
    .mockResolvedValueOnce({ result: first })
    .mockReturnValueOnce(stale.promise)
    .mockReturnValueOnce(current.promise);
  await show(1);
  await show(2);
  expect(state().allVotes).toBeNull();
  await show(1);
  await act(async () => stale.reject(new Error("offline")));
  expect(state()).toMatchObject({
    allVotes: null,
    loading: true,
    failed: false,
  });
  await act(async () => current.resolve({ result: second }));
  expect(state().allVotes).toEqual(second);
});

it("forces ten fresh transaction reads after popup close and supersedes a pending initial read", async () => {
  const late = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(late.promise)
    .mockResolvedValue({ result: second });
  await show(1, { popup: true });
  await act(async () => {
    void update();
  });
  await show(1);
  await act(async () => late.resolve({ result: first }));
  expect(state().allVotes).toEqual(second);
  await act(async () => vi.advanceTimersByTimeAsync(900));
  expect(backendApi.fetch).toHaveBeenCalledTimes(11);
  expect(state().loading).toBe(false);
});

it("keeps votes on a rejected refresh and stops polling when the referendum changes", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  backendApi.fetch
    .mockResolvedValueOnce({ result: first })
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({ result: second });
  await show(1, { popup: true });
  await act(async () => {
    void update();
  });
  expect(state()).toMatchObject({
    allVotes: first,
    loading: false,
    failed: true,
  });
  await show(2);
  await act(async () => vi.advanceTimersByTimeAsync(1000));
  expect(backendApi.fetch).toHaveBeenCalledTimes(3);
  expect(state()).toMatchObject({
    allVotes: second,
    loading: false,
    failed: false,
  });
});
