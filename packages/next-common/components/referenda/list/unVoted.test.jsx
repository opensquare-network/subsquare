// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useContextApi } from "next-common/context/api";
import { usePageProps } from "next-common/context/page";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { backendApi } from "next-common/services/nextApi";
import { extractReferendumCall } from "next-common/utils/preimage";
import myReferendaVoting from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import {
  ActiveReferendaProvider,
  useActiveReferendaContext,
} from "next-common/context/activeReferenda";
import { useUnVotedOnlyContext } from "./unVotedContext";
import { useRouter } from "next/router";
import ReferendaPage from "../../../../next/pages/referenda";

vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));
vi.mock("next-common/context/page", () => ({ usePageProps: vi.fn() }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({ default: vi.fn() }));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/preimage", () => ({
  extractReferendumCall: vi.fn(),
}));
vi.mock("next-common/lib", () => ({ withCommonProps: vi.fn() }));
vi.mock("next-common/utils/constants", () => ({
  defaultPageSize: 25,
  EmptyList: {},
}));
vi.mock("next-common/services/url", () => ({}));
vi.mock("next-common/services/serverSide", () => ({}));
vi.mock("next-common/components/layout/referendaLayout", () => ({
  default: ({ children }) => children,
}));
vi.mock(
  "next-common/components/referenda/trackPanel/referendaTrackPanel",
  () => ({
    default: () => null,
  }),
);
vi.mock("./unVotedContext", () => ({
  UnVotedOnlyProvider: ({ children }) => children,
  useUnVotedOnlyContext: vi.fn(),
}));
vi.mock("next/router", () => ({ useRouter: vi.fn() }));
vi.mock("@radix-ui/react-popover", () => {
  const container = ({ children }) => children;
  return {
    Root: container,
    Trigger: container,
    Portal: container,
    Content: container,
  };
});
vi.mock("@osn/icons/subsquare", () => ({ SystemFilter: () => null }));
vi.mock(
  "next-common/components/popup/fields/referendaStatusSelectField",
  () => ({ default: () => null }),
);
vi.mock("next-common/components/styled/containers/neutralPanel", () => ({
  NeutralPanel: ({ children }) => children,
}));
vi.mock("next-common/lib/button/primary", () => ({
  default: ({ onClick, children, loading }) => (
    <button disabled={loading} onClick={onClick}>
      {children}
    </button>
  ),
}));
vi.mock("next-common/lib/button/secondary", () => ({ default: () => null }));
vi.mock("next-common/components/toggleOption", () => ({
  default: ({ label, isOn, setIsOn }) => (
    <button onClick={() => setIsOn(!isOn)}>{label}</button>
  ),
}));
vi.mock("../unVotedOnlyOption", () => ({
  default: ({ isOn, setIsOn }) => (
    <button onClick={() => setIsOn(!isOn)}>Un-voted Only</button>
  ),
}));
vi.mock("./sortButton", () => ({ default: () => null }));
vi.mock("next-common/components/summary/newProposalButton", () => ({
  default: () => null,
}));
vi.mock("next-common/utils/gov2/list/normalizeReferendaListItem", () => ({
  default: (item) => item,
}));
vi.mock("next-common/components/postList/referendaPostList", () => ({
  default: (props) => {
    list = props;
    return (
      <>
        {props.titleCount}
        {props.titleExtra}
      </>
    );
  },
}));

let root, node, store, list, api, entries, votes, props;
const number = (value) => ({ toNumber: () => value });
const item = (referendumIndex) => ({ referendumIndex });
const entry = (id, isOngoing = true) => [
  { args: [number(id)] },
  { unwrap: () => ({ isOngoing, asOngoing: { id } }) },
];
const response = (...ids) => ({ result: { items: ids.map(item) } });
const serverPosts = { items: [item(700)], total: 100, page: 3, pageSize: 25 };

function show(unVotedOnly = true, address = "Alice") {
  useUnVotedOnlyContext.mockReturnValue({
    unVotedOnly,
    setUnVotedOnly: vi.fn(),
  });
  useRealAddress.mockReturnValue(address);
  return act(async () =>
    root.render(
      <Provider store={store}>
        <ReferendaPage />
      </Provider>,
    ),
  );
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  node = document.createElement("div");
  root = createRoot(node);
  store = configureStore({ reducer: { myReferendaVoting } });
  useRouter.mockReturnValue({ replace: vi.fn() });
  entries = vi.fn().mockResolvedValue([entry(0), entry(1, false), entry(2)]);
  votes = vi.fn().mockResolvedValue([]);
  const referendumInfoFor = Object.assign(
    vi.fn(async () => ({ toJSON: () => ({ ongoing: true }) })),
    { entries },
  );
  api = {
    query: {
      referenda: { referendumInfoFor },
      fellowshipReferenda: { referendumInfoFor },
      convictionVoting: { votingFor: { entries: votes } },
    },
  };
  useContextApi.mockReturnValue(api);
  props = {
    posts: serverPosts,
    status: "Deciding",
    isTreasury: "true",
    ongoing: "true",
  };
  usePageProps.mockReturnValue(props);
  backendApi.fetch.mockResolvedValue(response(0, 2));
});

afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("renders the server page with vote marks and no active scan or preimages", async () => {
  await show(false);
  expect(list).toMatchObject({
    items: serverPosts.items,
    titleCount: 100,
    pagination: { page: 3, total: 100 },
  });
  expect(votes).toHaveBeenCalledExactlyOnceWith("Alice");
  expect(entries).not.toHaveBeenCalled();
  expect(extractReferendumCall).not.toHaveBeenCalled();
  await show();
  await show(false);
  expect(entries).toHaveBeenCalledOnce();
  expect(list.items).toEqual(serverPosts.items);
});

it("does not filter without an account even on a direct unvoted URL", async () => {
  await show(true, null);
  expect(entries).not.toHaveBeenCalled();
  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(list.items).toEqual(serverPosts.items);
});

function button(label) {
  return [...node.querySelectorAll("button")].find(
    (el) => el.textContent === label,
  );
}

it("applies the unvoted toggle alone with a shallow update, or in the same navigation as other filters", async () => {
  await show(false);
  const { replace } = useRouter();
  const { setUnVotedOnly } = useUnVotedOnlyContext();
  await act(async () => button("Un-voted Only").click());
  await act(async () => button("Apply").click());
  expect(setUnVotedOnly).toHaveBeenCalledExactlyOnceWith(true);
  expect(replace).not.toHaveBeenCalled();
  await act(async () => button("Treasury related").click());
  await act(async () => button("Apply").click());
  expect(setUnVotedOnly).toHaveBeenCalledOnce();
  expect(replace).toHaveBeenCalledExactlyOnceWith({
    query: { status: "deciding", ongoing: true, unvoted: "true" },
  });
});

it("keeps filtering until active entries arrive, then loads only unvoted ongoing ids including zero", async () => {
  const pending = Promise.withResolvers();
  entries.mockReturnValueOnce(pending.promise);
  votes.mockResolvedValue([
    [
      { args: [null, number(10)] },
      {
        isCasting: true,
        asCasting: {
          votes: [[number(2), { isSplit: true, asSplit: { aye: 1, nay: 0 } }]],
          delegations: { votes: 0, capital: 0 },
          prior: [number(0), 0],
        },
      },
    ],
  ]);
  backendApi.fetch
    .mockResolvedValueOnce(response(2))
    .mockResolvedValueOnce(response(0));
  await show();
  expect(list.titleCount).toBe("Filtering un-voted...");
  expect(button("Apply").disabled).toBe(true);
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  await act(async () => pending.resolve([entry(0), entry(1, false), entry(2)]));
  expect(backendApi.fetch.mock.calls[1].slice(0, 2)).toEqual([
    "gov2/referendums?referendum_index=0",
    {
      status: "Deciding",
      is_treasury: true,
      ongoing: true,
      simple: 1,
      page_size: 1,
    },
  ]);
  expect(list.items).toEqual([item(0)]);
  expect(button("Apply").disabled).toBe(false);
  expect(extractReferendumCall).not.toHaveBeenCalled();
});

it("never reads proposal data in the index-only path", async () => {
  const ongoing = vi.fn();
  entries.mockResolvedValue([
    [
      { args: [number(0)] },
      {
        unwrap: () => ({
          isOngoing: true,
          get asOngoing() {
            return ongoing();
          },
        }),
      },
    ],
  ]);
  backendApi.fetch.mockResolvedValue(response(0));
  await show();
  expect(list.items).toEqual([item(0)]);
  expect(ongoing).not.toHaveBeenCalled();
  expect(extractReferendumCall).not.toHaveBeenCalled();
});

it("waits for votes, skips empty lookups and keeps the confirmed empty page valid", async () => {
  const pending = Promise.withResolvers();
  votes.mockReturnValueOnce(pending.promise);
  entries.mockResolvedValue([]);
  await show();
  expect(list.titleCount).toBe("Filtering un-voted...");
  await act(async () => pending.resolve([]));
  expect(list).toMatchObject({
    titleCount: 0,
    items: [],
    pagination: { page: 1 },
  });
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it.each(["votes", "entries", "posts", "rejected request", "malformed page"])(
  "recovers from failed %s without treating failure as an empty result",
  async (source) => {
    if (source === "votes") votes.mockRejectedValueOnce(new Error("votes"));
    if (source === "entries")
      entries.mockRejectedValueOnce(new Error("entries"));
    if (source === "posts")
      backendApi.fetch.mockResolvedValueOnce({ error: { status: 500 } });
    if (source === "rejected request")
      backendApi.fetch.mockRejectedValueOnce(new Error("offline"));
    if (source === "malformed page")
      backendApi.fetch.mockResolvedValueOnce({ result: {} });
    await show();
    expect(node.textContent).toContain("Retry");
    if (["votes", "entries"].includes(source))
      expect(backendApi.fetch).not.toHaveBeenCalled();
    await act(async () => button("Filtering failed. Retry").click());
    expect(list.items).toEqual([item(0), item(2)]);
    expect(node.textContent).not.toContain("Retry");
    if (source !== "entries") expect(entries).toHaveBeenCalledOnce();
  },
);

it("discards a delayed scan on API change and does not decode it", async () => {
  const pending = Promise.withResolvers();
  entries.mockReturnValueOnce(pending.promise);
  await show();
  useContextApi.mockReturnValue({ ...api });
  await show();
  const unwrap = vi.fn();
  await act(async () => pending.resolve([[{ args: [number(3)] }, { unwrap }]]));
  expect(unwrap).not.toHaveBeenCalled();
  expect(list.items).toEqual([item(0), item(2)]);
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it("waits through disconnect and only shows new results after reconnect", async () => {
  await show();
  useContextApi.mockReturnValue(null);
  await show();
  expect(list.titleCount).toBe("Filtering un-voted...");
  expect(list.items).toEqual(serverPosts.items);
  useContextApi.mockReturnValue(api);
  entries.mockResolvedValue([entry(8)]);
  backendApi.fetch.mockResolvedValue(response(8));
  await show();
  expect(list.items).toEqual([item(8)]);
  expect(entries).toHaveBeenCalledTimes(2);
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
});

it("does not interpret missing voting storage as a vote-free account", async () => {
  useContextApi.mockReturnValue({ query: { referenda: api.query.referenda } });
  await show();
  expect(node.textContent).toContain("Retry");
  expect(backendApi.fetch).not.toHaveBeenCalled();
  useContextApi.mockReturnValue(api);
  await show();
  expect(list.items).toEqual([item(0), item(2)]);
});

it("ignores late failures after the filter changes", async () => {
  const old = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce(response(0));
  await show();
  usePageProps.mockReturnValue({ ...props, isTreasury: "", ongoing: "" });
  await show();
  await act(async () => old.reject(new Error("obsolete")));
  expect(list.items).toEqual([item(0)]);
  expect(backendApi.fetch.mock.calls[1][1]).toMatchObject({
    is_treasury: false,
    ongoing: false,
  });
  expect(node.textContent).not.toContain("Retry");
  expect(entries).toHaveBeenCalledOnce();
});

it("aborts stale post reads across accounts and when leaving the filter", async () => {
  const first = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce(response(2));
  await show();
  await show(true, "Bob");
  await act(async () => first.resolve(response(0)));
  expect(list.items).toEqual([item(2)]);
  expect(backendApi.fetch.mock.calls[0][2].signal.aborted).toBe(true);
  const last = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(last.promise);
  await show(true, "Alice");
  await show(false);
  await act(async () => last.resolve(response(0)));
  expect(backendApi.fetch.mock.calls.at(-1)[2].signal.aborted).toBe(true);
  expect(list.items).toEqual(serverPosts.items);
});

it("clamps page three to the last valid page on shrink and retains it on growth", async () => {
  const ids = Array.from({ length: 52 }, (_, i) => i);
  entries.mockResolvedValue(ids.map((id) => entry(id)));
  backendApi.fetch
    .mockResolvedValueOnce(response(...ids))
    .mockResolvedValueOnce(response(...ids.slice(0, 26)))
    .mockResolvedValueOnce(response(...ids));
  await show();
  expect(list.pagination.buttonMode).toBe(true);
  await act(async () => list.pagination.onPageChange(null, 3));
  expect(list.items).toEqual([item(50), item(51)]);
  usePageProps.mockReturnValue({ ...props, status: "Confirming" });
  await show();
  expect(list).toMatchObject({
    items: [item(25)],
    pagination: { page: 2, total: 26 },
  });
  usePageProps.mockReturnValue(props);
  await show();
  expect(list.pagination.page).toBe(2);
  expect(list.items[0]).toEqual(item(25));
  expect(entries).toHaveBeenCalledOnce();
});

it("keeps full Fellowship referenda and tolerates a failed call lookup", async () => {
  let state;
  function Probe() {
    state = useActiveReferendaContext();
    return null;
  }
  const call = { section: "fellowshipCore", method: "promote" };
  extractReferendumCall
    .mockResolvedValueOnce(call)
    .mockRejectedValueOnce(new Error("missing"));
  await act(async () =>
    root.render(
      <ActiveReferendaProvider pallet="fellowshipReferenda">
        <Probe />
      </ActiveReferendaProvider>,
    ),
  );
  expect(state.activeReferenda).toEqual([
    { referendumIndex: 0, referendum: { id: 0 }, call },
    { referendumIndex: 2, referendum: { id: 2 }, call: null },
  ]);
  expect(extractReferendumCall).toHaveBeenCalledTimes(2);
  const refresh = Promise.withResolvers();
  entries.mockReturnValueOnce(refresh.promise);
  const previous = state.activeReferenda;
  await act(async () => state.fetch());
  expect(state.activeReferenda).toBe(previous);
  await act(async () => refresh.resolve([]));
  expect(state.activeReferenda).toEqual([]);
});
