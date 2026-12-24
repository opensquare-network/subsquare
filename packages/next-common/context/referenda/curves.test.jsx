// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { ReferendumCurvesProvider, useReferendaTallyHistory } from "./curves";
import { useSharedPopupOpenState } from "next-common/context/popup/switch";
import pallets from "next-common/utils/referendum/pallets";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/context/chain", () => ({ useChain: () => chain }));
vi.mock("next-common/context/referenda/pallet", () => ({
  useReferendaPallet: () => pallet,
}));

let root, host, requests, chain, pallet;

function Chart() {
  const history = useReferendaTallyHistory();
  return <output>{history?.[0]?.tally.ayes ?? "-"}</output>;
}

function Toggle() {
  const [visible, setVisible] = useSharedPopupOpenState();
  return (
    <button onClick={() => setVisible(!visible)}>
      {visible ? "close" : "open"}
    </button>
  );
}

function Detail({ index = 0, tab = true, popup = false }) {
  return (
    <ReferendumCurvesProvider index={index}>
      {pallet === pallets.openGov && index != null && <Toggle />}
      {tab && <Chart />}
      {popup && <Chart />}
    </ReferendumCurvesProvider>
  );
}

function show({
  pallet: nextPallet = pallets.openGov,
  chain: nextChain = "polkadot",
  ...props
} = {}) {
  pallet = nextPallet;
  chain = nextChain;
  return act(async () => root.render(<Detail {...props} />));
}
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
  chain = "polkadot";
  pallet = pallets.openGov;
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

it("aborts on chain changes and ignores old responses even after returning", async () => {
  await show();
  await show({ chain: "kusama" });
  await show();
  expect(requests.map(({ signal }) => signal.aborted)).toEqual([
    true,
    true,
    false,
  ]);
  await respond(2, 16);
  await respond(0, 7);
  await respond(1, 4);
  expect(values()).toEqual(["16"]);
  await act(async () => root.render(null));
  expect(requests[2].signal.aborted).toBe(true);
});

it.each(["error", "reject", "invalid"])(
  "retries a failed read on the next chart mount (%s)",
  async (reason) => {
    await show();
    await act(async () => {
      if (reason === "reject") requests[0].reject(new Error("offline"));
      else
        requests[0].resolve(
          reason === "error" ? { error: { status: 503 } } : { result: {} },
        );
    });
    expect(requests).toHaveLength(1);
    await show({ popup: true });
    expect(requests).toHaveLength(2);
    await respond(1, 13);
    expect(values()).toEqual(["13", "13"]);
  },
);

it("reuses an empty history after reopening", async () => {
  await show();
  await act(async () => requests[0].resolve({ result: [] }));
  await show({ tab: false });
  await show({ popup: true });
  expect(requests).toHaveLength(1);
});
