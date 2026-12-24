// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import { Provider, useDispatch } from "react-redux";
import { backendApi } from "next-common/services/nextApi";
import referendaThresholdCurves, {
  useReferendaTallyHistory,
  useThresholdCurvesVisible,
  setPopupVisible,
} from "next-common/store/reducers/referenda/thresholdCurves";
import useOpenGov from "next-common/utils/hooks/referenda/useFetchReferendaTallyHistory";
import useFellowship from "next-common/utils/hooks/fellowship/useFetchFellowshipReferendaTallyHistory";
import pallets from "next-common/utils/referendum/pallets";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
let root, host, store, requests;
function Chart({ index, pallet }) {
  const useFetch = pallet === pallets.openGov ? useOpenGov : useFellowship;
  useFetch(index);
  const history = useReferendaTallyHistory();
  return <output>{history?.[0]?.tally.ayes ?? "-"}</output>;
}
function Toggle() {
  const dispatch = useDispatch();
  const visible = useThresholdCurvesVisible();
  return (
    <button onClick={() => dispatch(setPopupVisible(!visible))}>
      {visible ? "close" : "open"}
    </button>
  );
}
function Detail({
  index = 0,
  pallet = pallets.openGov,
  tab = true,
  popup = false,
}) {
  return (
    <Provider store={store}>
      <Toggle />
      {tab && <Chart index={index} pallet={pallet} />}
      {popup && <Chart index={index} pallet={pallet} />}
    </Provider>
  );
}
const show = (props) => act(async () => root.render(<Detail {...props} />));
const values = () =>
  Array.from(host.querySelectorAll("output"), (node) => node.textContent);
function respond(i, ayes) {
  return act(async () =>
    requests[i].resolve({ result: [{ tally: { ayes } }] }),
  );
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
  store = configureStore({ reducer: { referendaThresholdCurves } });
  requests = [];
  backendApi.fetch
    .mockReset()
    .mockImplementation((path, params, { signal } = {}) => {
      const task = Promise.withResolvers();
      requests.push({ path, signal, ...task });
      return task.promise;
    });
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("does not fetch on the server or before a chart mounts", async () => {
  expect(renderToString(<Detail />)).toContain("open");
  await show({ tab: false });
  expect(requests).toHaveLength(0);
});
it.each([
  [pallets.openGov, "gov2"],
  [pallets.fellowship, "fellowship"],
])("loads the %s endpoint including index zero", async (pallet, prefix) => {
  await show({ pallet });
  expect(requests.map((r) => r.path)).toEqual([
    `${prefix}/referenda/0/tally-history`,
  ]);
  expect(values()).toEqual(["-"]);
  await respond(0, 12);
  expect(values()).toEqual(["12"]);
});
it("keeps a chart open and close control", async () => {
  await show({ tab: false });
  const button = host.querySelector("button");
  act(() => button.click());
  expect(button.textContent).toBe("close");
  act(() => button.click());
  expect(button.textContent).toBe("open");
});

it("shares a pending read and successful result across the tab and popup", async () => {
  await show({ popup: true });
  expect(requests).toHaveLength(1);
  await respond(0, 8);
  expect(values()).toEqual(["8", "8"]);
  await show({ tab: false });
  await show({ tab: false, popup: true });
  expect(values()).toEqual(["8"]);
  expect(requests).toHaveLength(1);
});
it("never displays the previous referendum while a new one loads", async () => {
  await show();
  await respond(0, 4);
  await show({ index: 1 });
  expect(values()).toEqual(["-"]);
});
it("ignores a late OpenGov request after switching to Fellowship at the same index", async () => {
  await show();
  await show({ pallet: pallets.fellowship });
  await respond(1, 10);
  await respond(0, 30);
  expect(values()).toEqual(["10"]);
});
it("does not ask Fellowship for Ambassador tally history", async () => {
  await show({ pallet: pallets.ambassador });
  expect(requests).toHaveLength(0);
});
it("skips a missing index", async () => {
  await show({ index: null });
  expect(requests).toHaveLength(0);
});
it("does not carry an open popup to another referendum", async () => {
  await show();
  act(() => host.querySelector("button").click());
  await show({ index: 1 });
  expect(host.querySelector("button").textContent).toBe("open");
});
it("separates simultaneously mounted details", async () => {
  await act(async () =>
    root.render(
      <>
        <Detail />
        <Detail index={1} />
      </>,
    ),
  );
  await respond(1, 15);
  await respond(0, 9);
  expect(values()).toEqual(["9", "15"]);
});
