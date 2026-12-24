// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import DataListBody from "../../dataList/body";
import { useReferendaTableItems } from "../referenda";
import useSubReferendumInfo from "./useSubReferendumInfo";

let api, container, root, renders, subscribe;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/nav", () => ({ useNavCollapsed: () => [false] }));
vi.mock("next-common/components/Descriptions", () => ({}));
vi.mock("next-common/hooks/useIsNarrowView", () => ({ default: () => false }));
vi.mock("next-common/context/chain", () => ({ useChainSettings: () => ({}) }));
vi.mock("next-common/components/postList/columns/referendumStatus", () => ({
  default: () => ({}),
}));
vi.mock("next-common/utils/gov2/list/normalizeReferendaListItem", () => ({
  default: (item) => item,
}));
vi.mock("./fetchAndPopulateDetail", () => ({
  fetchAndPopulateDetail: vi.fn(),
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("@osn/icons/subsquare", () => ({ SystemClose: () => null }));
vi.mock("next-common/lib/dynamic/popup", () => ({
  default:
    () =>
    ({ referendumIndex }) => <output>{referendumIndex}</output>,
}));
vi.mock("next-common/components/postList/postTitle", () => ({}));
vi.mock("next-common/components/valueDisplay", () => ({}));
vi.mock("next-common/utils", () => ({ cn: () => "" }));
vi.mock("next-common/utils/constants", () => ({}));
vi.mock("next-common/utils/consts/settings", () => ({}));

const deposit = { amount: 10 };
const approved = { approved: [1, deposit, deposit] };
const ongoing = { ongoing: {} };
const some = (value) => ({
  isSome: true,
  unwrap: () => ({ toJSON: () => value }),
});
const latest = () => renders.at(-1);
const emit = (call, value) => act(() => subscribe.mock.calls[call][1](value));

function Probe({ pallet, index }) {
  renders.push(useSubReferendumInfo(pallet, index));
  return null;
}

async function show(index, pallet = "referenda") {
  renders = [];
  await act(async () => root.render(<Probe pallet={pallet} index={index} />));
  return renders[0];
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  subscribe = vi.fn(async () => vi.fn());
  api = { query: { referenda: { referendumInfoFor: subscribe } } };
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it.each(["api", "pallet", "index"])(
  "hides old info on the first render across %s changes and a return before B emits",
  async (change) => {
    const first = api;
    const fellowship = vi.fn((...args) => subscribe(...args));
    api.query.fellowshipReferenda = { referendumInfoFor: fellowship };
    await show(0);
    expect(subscribe).toHaveBeenCalledExactlyOnceWith(0, expect.any(Function));
    emit(0, some(approved));
    expect(await show(0)).toBe(approved);
    expect(subscribe).toHaveBeenCalledOnce();

    if (change === "api") {
      api = { ...first };
    }
    const index = change === "index" ? 9 : 0;
    const pallet = change === "pallet" ? "fellowshipReferenda" : "referenda";
    expect(await show(index, pallet)).toBeUndefined();
    expect(subscribe).toHaveBeenLastCalledWith(index, expect.any(Function));
    expect(fellowship).toHaveBeenCalledTimes(change === "pallet" ? 1 : 0);
    api = first;
    expect(await show(0)).toBeUndefined();
    expect(subscribe).toHaveBeenCalledTimes(3);
    emit(2, some(ongoing));
    emit(0, some(approved));
    emit(1, { isSome: false });
    expect(latest()).toBe(ongoing);
  },
);

it("skips absent indices, disconnected nodes and missing storage, then recovers", async () => {
  const connected = api;
  await show(undefined);
  await show(null);
  expect(subscribe).not.toHaveBeenCalled();
  await show(0);
  emit(0, some(approved));
  for (const node of [null, { query: {} }, { query: { referenda: {} } }]) {
    api = node;
    expect(await show(0)).toBeUndefined();
  }
  api = connected;
  expect(await show(0)).toBeUndefined();
  emit(1, some(ongoing));
  expect(latest()).toBe(ongoing);
});

it.each(["throw", "reject"])(
  "clears provisional data after a subscription %s",
  async (failure) => {
    subscribe.mockImplementationOnce((_, notify) => {
      notify(some(approved));
      const error = new Error("offline");
      if (failure === "throw") {
        throw error;
      }
      return Promise.reject(error);
    });
    await show(0);
    expect(latest()).toBeUndefined();
    emit(0, some(approved));
    expect(latest()).toBeUndefined();
    await show(1);
    emit(1, some(ongoing));
    expect(latest()).toBe(ongoing);
  },
);

it("ignores an earlier rejection and recovers from a decoding error", async () => {
  const pending = Promise.withResolvers();
  subscribe.mockReturnValueOnce(pending.promise);
  await show(7);
  await show(9);
  emit(1, some(approved));
  await act(async () => pending.reject(new Error("old node")));
  expect(latest()).toBe(approved);
  emit(1, {
    isSome: true,
    unwrap: () => {
      throw new Error("bad data");
    },
  });
  expect(latest()).toBeUndefined();
  emit(1, some(ongoing));
  expect(latest()).toBe(ongoing);
});

it("stops ready and late subscriptions exactly once after switching and unmounting", async () => {
  const first = Promise.withResolvers();
  const last = Promise.withResolvers();
  const stops = [vi.fn(), vi.fn(), vi.fn()];
  subscribe
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce(stops[1])
    .mockReturnValueOnce(last.promise);
  await show(7);
  await show(9);
  await act(async () => first.resolve(stops[0]));
  expect(stops[0]).toHaveBeenCalledOnce();
  expect(stops[1]).not.toHaveBeenCalled();
  await show(0);
  expect(stops[1]).toHaveBeenCalledOnce();
  act(() => root.render(null));
  const unwrap = vi.fn();
  emit(2, { isSome: true, unwrap });
  expect(unwrap).not.toHaveBeenCalled();
  await act(async () => last.resolve(stops[2]));
  for (const stop of stops) {
    expect(stop).toHaveBeenCalledOnce();
  }
});

function RefundRows({ referendumIndex }) {
  const rows = [{ referendumIndex }];
  return useReferendaTableItems(rows, rows).map(({ name, columns }) => {
    const action = columns.at(-1);
    return (
      <DataListBody
        key={name}
        columns={[action]}
        rows={[[action.cellRender(rows[0])]]}
      />
    );
  });
}

const showRows = (index) =>
  act(async () => root.render(<RefundRows referendumIndex={index} />));
const buttons = () => [...container.querySelectorAll("[role=listitem] button")];
const enabled = () => buttons().map((button) => !button.disabled);
function publish(option) {
  act(() =>
    subscribe.mock.calls.slice(-2).forEach(([, notify]) => notify(option)),
  );
}

const zero = { amount: "0" };
it.each([
  ["approved", approved, [true, true]],
  ["cancelled", { cancelled: [1, deposit, deposit] }, [true, true]],
  ["rejected", { rejected: [1, deposit, deposit] }, [false, true]],
  ["timedOut", { timedOut: [1, deposit, deposit] }, [false, true]],
  ["ongoing", ongoing, [false, false]],
  ["refunded", { approved: [1, null, null] }, [false, false]],
  ["submission refunded", { approved: [1, null, deposit] }, [false, true]],
  ["decision refunded", { approved: [1, deposit, null] }, [true, false]],
  ["zero amounts", { approved: [1, zero, zero] }, [true, true]],
])(
  "preserves submission and decision refund buttons for %s",
  async (_, info, expected) => {
    await showRows(0);
    expect(enabled()).toEqual([false, false]);
    publish(some(info));
    expect(enabled()).toEqual(expected);
  },
);

it("disables both refund rows on None and recovers on the same subscriptions", async () => {
  await showRows(7);
  publish(some(approved));
  expect(enabled()).toEqual([true, true]);
  publish({ isSome: false });
  expect(enabled()).toEqual([false, false]);
  publish(some(approved));
  expect(enabled()).toEqual([true, true]);
  expect(subscribe).toHaveBeenCalledTimes(2);
});

it("does not reuse eligibility or retarget open popups when the first row changes", async () => {
  await showRows(7);
  publish(some(approved));
  act(() => buttons().forEach((button) => button.click()));
  expect(
    [...container.querySelectorAll("output")].map((node) => node.textContent),
  ).toEqual(["7", "7"]);
  await showRows(9);
  expect(container.querySelector("output")).toBeNull();
  expect(enabled()).toEqual([false, false]);
  expect(subscribe.mock.calls.map(([index]) => index)).toEqual([7, 7, 9, 9]);
  publish(some(ongoing));
  emit(0, some(approved));
  emit(1, some(approved));
  expect(enabled()).toEqual([false, false]);
});
