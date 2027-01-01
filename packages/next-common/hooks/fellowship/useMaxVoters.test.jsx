// @vitest-environment jsdom
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useMaxVoters from "./useMaxVoters";

vi.mock("next-common/context/api", () => ({}));
vi.mock("next-common/context/chain", () => ({ useChain: () => "collectives" }));
vi.mock("next-common/context/post", () => ({
  useOnchainData: () => ({ tally: { electorate: 90 } }),
}));
vi.mock("next-common/context/post/gov2/track", () => ({
  useTrack: () => ({ id: track }),
}));
vi.mock("next-common/context/collectives/collectives", () => ({
  useRankedCollectivePallet: () => "fellowshipCollective",
}));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  useConditionalContextApi: () => api,
}));
vi.mock(
  "next-common/context/post/referenda/useReferendumVotingFinishHeight",
  () => ({
    default: () => finishHeight,
  }),
);

let api, track, finishHeight, root, container;
function Voters() {
  return useMaxVoters();
}
async function show(id, height) {
  track = id;
  finishHeight = height;
  await act(async () => root.render(<Voters />));
  vi.runOnlyPendingTimers();
  return container.textContent;
}
function connect(count) {
  const stop = vi.fn();
  const memberCount = vi.fn(async (rank, publish) => {
    if (!publish) return count;
    if (count != null) publish(count);
    return stop;
  });
  memberCount.key = (rank) => `memberCount:${rank}`;
  api = { rpc: {}, query: { fellowshipCollective: { memberCount } } };
  return { memberCount, stop };
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([41, 42, 43])(
  "counts rank 3+ members for Kill Switch track %i",
  async (id) => {
    const { memberCount } = connect(32);
    expect(await show(id)).toBe("32");
    expect(memberCount).toHaveBeenCalledWith(3, expect.any(Function));
  },
);

it("uses only the recorded electorate for finished votes across live visits", async () => {
  const historical = connect(75);
  delete api.rpc;
  expect(await show(1, 100)).toBe("90");
  expect.soft(historical.memberCount).not.toHaveBeenCalled();

  const live = connect(12);
  expect(await show(11)).toBe("12");
  expect(live.memberCount).toHaveBeenCalledWith(3, expect.any(Function));
  expect(await show(11, 101)).toBe("90");
  expect(live.stop).toHaveBeenCalledOnce();
});

it("isolates live updates by rank and API and ignores stale callbacks", async () => {
  const first = connect();
  expect(await show(0)).toBe("90");
  expect(first.memberCount).toHaveBeenCalledWith(0, expect.any(Function));
  const update = first.memberCount.mock.calls[0][1];
  act(() => update(75));
  expect(container.textContent).toBe("75");
  act(() => update(0));
  expect(container.textContent).toBe("0");

  expect(await show(3)).toBe("90");
  expect(first.stop).toHaveBeenCalledOnce();
  const rankThree = first.memberCount.mock.calls[1][1];
  act(() => rankThree(12));
  expect(container.textContent).toBe("12");
  const second = connect(8);
  expect(await show(3)).toBe("8");
  expect(first.stop).toHaveBeenCalledTimes(2);
  act(() => rankThree(22));
  expect(container.textContent).toBe("8");
  expect(second.memberCount).toHaveBeenCalledOnce();
});
