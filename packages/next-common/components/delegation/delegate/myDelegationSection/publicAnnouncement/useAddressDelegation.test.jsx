// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import democracyDelegates, {
  democracyMyDelegateSelector,
  setDemocracyDelegatesTriggerUpdate,
} from "next-common/store/reducers/democracy/delegates";
import referendaDelegates, {
  referendaMyDelegateSelector,
  setReferendaDelegatesTriggerUpdate,
} from "next-common/store/reducers/referenda/delegates";
import useAddressDelegation, {
  useMyDemocracyDelegation,
  useMyReferendaDelegation,
} from "./useAddressDelegation";

let root, store, tab, user, current;
vi.mock("next-common/components/profile/votingHistory/common", () => ({
  Referenda: "Referenda",
  Democracy: "Democracy",
  useModuleTab: () => tab,
}));
vi.mock("next-common/context/user", () => ({ useUser: () => user }));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));

function Announcement({ address }) {
  current = useAddressDelegation(address);
  return null;
}

function MyCard({ useMine }) {
  current = useMine();
  return null;
}

function render(element) {
  return act(async () => {
    root.render(<Provider store={store}>{element}</Provider>);
  });
}

function dispatch(action) {
  return act(async () => {
    store.dispatch(action);
  });
}

const paths = () => backendApi.fetch.mock.calls.map(([path]) => path);

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  store = configureStore({
    reducer: { democracyDelegates, referendaDelegates },
  });
  backendApi.fetch.mockReset();
  user = null;
  tab = "Referenda";
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("reads the announcement from the active tab without replacing my card", async () => {
  const result = { address: "proxy" };
  backendApi.fetch.mockResolvedValue({ result });
  await render(<Announcement address="proxy" />);
  expect(current).toMatchObject({ value: result, loading: false });
  await dispatch(setDemocracyDelegatesTriggerUpdate());
  expect(backendApi.fetch).toHaveBeenCalledOnce();

  tab = "Democracy";
  await render(<Announcement address="proxy" />);
  await dispatch(setDemocracyDelegatesTriggerUpdate());
  expect(paths()).toEqual([
    "delegation/referenda/delegates/proxy",
    "delegation/democracy/delegates/proxy",
    "delegation/democracy/delegates/proxy",
  ]);
  expect(referendaMyDelegateSelector(store.getState())).toBeNull();
  expect(democracyMyDelegateSelector(store.getState())).toBeNull();
});

it("skips a null announcement address", async () => {
  await render(<Announcement address={null} />);
  expect(current).toMatchObject({ value: null, loading: false });
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("hides the previous proxy and ignores a late response after a tab switch", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch
    .mockResolvedValueOnce({ result: { address: "A" } })
    .mockReturnValueOnce(pending.promise);
  await render(<Announcement address="A" />);
  await render(<Announcement address="B" />);
  expect(current).toMatchObject({ value: null, loading: true });

  tab = "Democracy";
  const result = { address: "B", manifesto: { text: "Democracy" } };
  backendApi.fetch.mockResolvedValueOnce({ result });
  await render(<Announcement address="B" />);
  await act(async () => pending.resolve({ result: { address: "B" } }));
  expect(current).toMatchObject({ value: result, loading: false });
});

it("clears a failed announcement and recovers on the next refresh", async () => {
  const result = { address: "A" };
  const error = { status: 500, message: "offline" };
  backendApi.fetch
    .mockResolvedValueOnce({ result })
    .mockResolvedValueOnce({ error })
    .mockResolvedValueOnce({ result });
  await render(<Announcement address="A" />);
  expect(current.value).toEqual(result);
  await dispatch(setReferendaDelegatesTriggerUpdate());
  expect(current).toMatchObject({
    value: null,
    loading: false,
    failed: true,
    error,
  });
  await dispatch(setReferendaDelegatesTriggerUpdate());
  expect(current).toMatchObject({ value: result, failed: false, error: null });
});

describe.each([
  {
    module: "referenda",
    otherTab: "Democracy",
    useMine: useMyReferendaDelegation,
    select: referendaMyDelegateSelector,
    refresh: setReferendaDelegatesTriggerUpdate,
    otherRefresh: setDemocracyDelegatesTriggerUpdate,
  },
  {
    module: "democracy",
    otherTab: "Referenda",
    useMine: useMyDemocracyDelegation,
    select: democracyMyDelegateSelector,
    refresh: setDemocracyDelegatesTriggerUpdate,
    otherRefresh: setReferendaDelegatesTriggerUpdate,
  },
])("$module card", (config) => {
  const { module, otherTab, useMine, select, refresh, otherRefresh } = config;

  it("uses its own module and refreshes the current real address", async () => {
    tab = otherTab;
    await render(<MyCard useMine={useMine} />);
    expect(current).toBeNull();
    expect(backendApi.fetch).not.toHaveBeenCalled();

    user = { address: "A" };
    backendApi.fetch.mockResolvedValueOnce({ result: user });
    await render(<MyCard useMine={useMine} />);
    expect(current).toEqual(user);
    expect(select(store.getState())).toEqual(user);

    user = { address: "A", proxyAddress: "B" };
    backendApi.fetch.mockResolvedValueOnce({ result: { address: "B" } });
    await render(<MyCard useMine={useMine} />);
    await dispatch(otherRefresh());
    expect(backendApi.fetch).toHaveBeenCalledTimes(2);

    const updated = { address: "B", manifesto: { text: "updated" } };
    backendApi.fetch.mockResolvedValueOnce({ result: updated });
    await dispatch(refresh());
    expect(paths()).toEqual([
      `delegation/${module}/delegates/A`,
      `delegation/${module}/delegates/B`,
      `delegation/${module}/delegates/B`,
    ]);
    expect(current).toEqual(updated);
    expect(select(store.getState())).toEqual(updated);
  });

  it("clears the previous card while switching accounts and on logout", async () => {
    const pending = Promise.withResolvers();
    user = { address: "A" };
    backendApi.fetch
      .mockResolvedValueOnce({ result: user })
      .mockReturnValueOnce(pending.promise);
    await render(<MyCard useMine={useMine} />);
    user = { address: "B" };
    await render(<MyCard useMine={useMine} />);
    expect(current).toBeNull();
    expect(select(store.getState())).toBeNull();
    await act(async () => pending.resolve({ result: user }));
    expect(current).toEqual(user);

    user = null;
    await render(<MyCard useMine={useMine} />);
    expect(backendApi.fetch).toHaveBeenCalledTimes(2);
    expect(current).toBeNull();
    expect(select(store.getState())).toBeNull();
  });

  it("clears the card and Redux when a refresh returns no delegate", async () => {
    user = { address: "A" };
    backendApi.fetch
      .mockResolvedValueOnce({ result: user })
      .mockResolvedValueOnce({ result: null });
    await render(<MyCard useMine={useMine} />);
    expect(current).toEqual(user);
    await dispatch(refresh());
    expect(current).toBeNull();
    expect(select(store.getState())).toBeNull();
  });

  it("ignores A's late response after B has loaded", async () => {
    const pending = Promise.withResolvers();
    user = { address: "A" };
    backendApi.fetch.mockReturnValueOnce(pending.promise);
    await render(<MyCard useMine={useMine} />);
    user = { address: "B" };
    backendApi.fetch.mockResolvedValueOnce({ result: user });
    await render(<MyCard useMine={useMine} />);
    await act(async () => pending.resolve({ result: { address: "A" } }));
    expect(current).toEqual(user);
    expect(select(store.getState())).toEqual(user);
  });

  it("ignores a late response from before a refresh", async () => {
    const pending = Promise.withResolvers();
    user = { address: "A" };
    backendApi.fetch
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce({ result: null });
    await render(<MyCard useMine={useMine} />);
    await dispatch(refresh());
    await act(async () => pending.resolve({ result: user }));
    expect(current).toBeNull();
    expect(select(store.getState())).toBeNull();
  });
});

it("reads the active address only once for the publisher and pinned card", async () => {
 user = { address:"A" };
 backendApi.fetch.mockResolvedValue({result:user});
 await render(<><Announcement address="A"/><MyCard useMine={useMyReferendaDelegation}/></>);
 expect(paths()).toEqual(["delegation/referenda/delegates/A"]);
});
