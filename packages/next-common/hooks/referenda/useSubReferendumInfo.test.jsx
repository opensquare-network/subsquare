// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ReferendumInfoProvider } from "next-common/context/referenda/info";
import {
  useDecisionDeposit,
  useReferendumInfo,
  useReferendumTally,
} from "./useReferendumInfo";

const dispatch = vi.fn();
vi.mock("react-redux", () => ({ useDispatch: () => dispatch }));
vi.mock("next-common/store/reducers/referenda/votes", () => ({
  triggerFetchVotes: () => ({ type: "votes" }),
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/post", () => ({ useOnchainData: () => onchain }));
vi.mock("next-common/context/referenda/pallet", () => ({
  useReferendaPallet: () => pallet,
}));
vi.mock(
  "next-common/context/post/referenda/useReferendumVotingFinishHeight",
  () => ({ default: () => finishHeight }),
);

const indexed = { decisionDeposit: 10, tally: { ayes: 20 } };
const live = { decisionDeposit: 30, tally: { ayes: 40 } };
const ongoing = (value = live) => ({
  isSome: true,
  unwrap: () => ({ isOngoing: true, asOngoing: { toJSON: () => value } }),
});
let api, subscribe, stop, onchain, pallet, finishHeight, root, host;

function Reader() {
  const info = useReferendumInfo();
  const deposit = useDecisionDeposit();
  const tally = useReferendumTally();
  return <output>{[info.tally.ayes, deposit, tally.ayes].join("/")}</output>;
}

function Detail() {
  return (
    <ReferendumInfoProvider>
      <Reader />
      <Reader />
    </ReferendumInfoProvider>
  );
}

function render(children = <Detail />) {
  return act(async () => root.render(children));
}
const values = () =>
  Array.from(host.querySelectorAll("output"), (node) => node.textContent);
const emit = (value, index = 0) =>
  act(() => {
    subscribe.mock.calls[index][1](value);
  });

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
  stop = vi.fn();
  subscribe = vi.fn().mockResolvedValue(stop);
  pallet = "referenda";
  finishHeight = undefined;
  onchain = { referendumIndex: 0, info: indexed, tally: { ayes: 50 } };
  api = {
    query: Object.fromEntries(
      ["referenda", "fellowshipReferenda", "ambassadorReferenda"].map(
        (name) => [name, { referendumInfoFor: subscribe }],
      ),
    ),
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("renders indexed data on the server without subscribing", () => {
  expect(renderToString(<Detail />)).toContain("20/10/50");
  expect(subscribe).not.toHaveBeenCalled();
});

it("reads a DV row from its post alone", async () => {
  await render(<Reader />);
  expect(values()).toEqual(["20/10/50"]);
  onchain = { ...onchain, tally: undefined };
  await render(<Reader />);
  expect(values()).toEqual(["20/10/20"]);
  expect(subscribe).not.toHaveBeenCalled();
});

it.each(["referenda", "fellowshipReferenda", "ambassadorReferenda"])(
  "shares successive live updates from one %s subscription",
  async (name) => {
    pallet = name;
    await render();
    expect(values()).toEqual(["20/10/50", "20/10/50"]);
    expect(subscribe).toHaveBeenCalledExactlyOnceWith(0, expect.any(Function));
    emit(ongoing());
    expect(values()).toEqual(["40/30/40", "40/30/40"]);
    emit({ isSome: false });
    emit({ isSome: true, unwrap: () => ({ isOngoing: false }) });
    expect(values()).toEqual(["40/30/40", "40/30/40"]);
    emit(ongoing({ decisionDeposit: 60, tally: { ayes: 70 } }));
    expect(values()).toEqual(["70/60/70", "70/60/70"]);
    expect(subscribe).toHaveBeenCalledOnce();
    await render(null);
    expect(stop).toHaveBeenCalledOnce();
  },
);

it("uses the final tally after voting ends", async () => {
  await render();
  emit(ongoing());
  finishHeight = 100;
  await render();
  expect(values()[0]).toBe("20/10/50");
  expect(stop).toHaveBeenCalledOnce();
  onchain = { ...onchain, tally: undefined };
  await render();
  expect(values()[0]).toBe("20/10/20");
  expect(subscribe).toHaveBeenCalledOnce();
});

it.each(["no api", "no storage", "no index", "finish at zero"])(
  "keeps indexed info with %s",
  async (reason) => {
    if (reason === "no api") api = null;
    if (reason === "no storage") api = { query: {} };
    if (reason === "no index") onchain.referendumIndex = null;
    if (reason === "finish at zero") finishHeight = 0;
    await render();
    expect(values()[0]).toBe("20/10/20");
    expect(subscribe).not.toHaveBeenCalled();
  },
);

it("ignores late callbacks and releases a delayed handle when switching referenda", async () => {
  const pending = Promise.withResolvers(),
    oldStop = vi.fn();
  subscribe.mockReturnValueOnce(pending.promise);
  await render();
  onchain = { ...onchain, referendumIndex: 1 };
  await render();
  emit(ongoing());
  pending.resolve(oldStop);
  await pending.promise;
  expect(oldStop).toHaveBeenCalledOnce();
  expect(values()).toEqual(["20/10/50", "20/10/50"]);
  emit(ongoing(), 1);
  expect(values()).toEqual(["40/30/40", "40/30/40"]);
  emit(ongoing(indexed), 0);
  expect(values()).toEqual(["40/30/40", "40/30/40"]);
});

it("falls back to indexed info after a failed subscription", async () => {
  const error = new Error("offline");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  subscribe.mockRejectedValueOnce(error);
  await render();
  expect(values()).toEqual(["20/10/20", "20/10/20"]);
  expect(log).toHaveBeenCalledWith(error);
  expect(subscribe).toHaveBeenCalledOnce();
});

it("keeps simultaneous details and an unrelated DV row isolated", async () => {
  await render(
    <>
      <Detail />
      <Detail />
      <Reader />
    </>,
  );
  emit(ongoing());
  expect(values()).toEqual([
    "40/30/40",
    "40/30/40",
    "20/10/50",
    "20/10/50",
    "20/10/50",
  ]);
  emit(ongoing({ decisionDeposit: 60, tally: { ayes: 70 } }), 1);
  await render(
    <>
      <Detail />
      <Reader />
    </>,
  );
  expect(values()).toEqual(["40/30/40", "40/30/40", "20/10/50"]);
});

it.each(["api", "pallet", "index"])(
  "hides the old snapshot on the first render after a change of %s",
  async (change) => {
    const seen = [];
    function Probe() {
      seen.push(useReferendumInfo());
      return null;
    }
    const show = () =>
      render(
        <ReferendumInfoProvider>
          <Probe />
        </ReferendumInfoProvider>,
      );
    await show();
    emit(ongoing());
    expect(seen.at(-1)).toEqual(live);
    seen.length = 0;
    if (change === "api") api = { ...api };
    if (change === "pallet") pallet = "fellowshipReferenda";
    if (change === "index") onchain = { ...onchain, referendumIndex: 1 };
    await show();
    expect(seen[0]).toEqual(indexed);
    expect(stop).toHaveBeenCalledOnce();
    emit(ongoing(), 0);
    expect(seen.at(-1)).toEqual(indexed);
    expect(subscribe).toHaveBeenCalledTimes(2);
    emit(ongoing(), 1);
    expect(seen.at(-1)).toEqual(live);
  },
);

it("waits for a fresh callback when returning to the same node", async () => {
  const firstApi = api;
  await render();
  emit(ongoing());
  api = { ...firstApi };
  await render();
  api = firstApi;
  await render();
  expect(values()[0]).toBe("20/10/50");
  emit(ongoing(), 0);
  emit(ongoing(), 1);
  expect(values()[0]).toBe("20/10/50");
  emit(ongoing(), 2);
  expect(values()[0]).toBe("40/30/40");
  expect(subscribe).toHaveBeenCalledTimes(3);
  expect(stop).toHaveBeenCalledTimes(2);
});
