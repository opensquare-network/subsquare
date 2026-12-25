// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useReferendaVotes } from "next-common/context/referenda/votes";
import OpenGovBubble from "../../gov2/referendum/votesBubble";
import { DemocracyVotesContext } from "next-common/context/democracy/referenda/votesContext";
import { deriveVotes } from "next-common/utils/democracy/votes/derive";
import DemocracyBubble from "../../democracy/referendum/votesBubble";

vi.mock("next-common/context/chain", () => ({ useChain: () => chain }));
vi.mock("next-common/context/nav", () => ({ useNavCollapsed: () => [false] }));
vi.mock("next-common/utils", () => ({
  cn: () => "",
  isSameAddress: (a, b) => a === b,
}));
vi.mock("@osn/icons/subsquare", () => ({
  SystemLoading: () => "Loading",
  SystemEmptyBox: () => null,
  SystemMenu: () => null,
}));
vi.mock("./bubbleContent", () => ({ default: () => null }));
vi.mock("next-common/context/post", () => ({ usePost: () => ({ track: 0 }) }));
vi.mock(
  "next-common/context/post/referenda/useReferendumVotingFinishHeight",
  () => ({
    useReferendumVotingFinishIndexer: () => undefined,
  }),
);
vi.mock("next-common/utils/dv", () => ({
  getDvCandidates: () => [{ address: "alice", role: "delegate" }],
}));
vi.mock("next-common/lib/dynamic/popup", () => ({ default: () => () => null }));
vi.mock("next-common/lib/button/secondary", () => ({ default: () => null }));
vi.mock("next-common/components/styled/lineStatistic", () => ({
  default: ({ children }) => children,
  LineStatisticDecimalsItem: ({ label, value, percentage }) =>
    `${label} ${value} (${percentage}%)`,
}));
vi.mock("next-common/components/charts/circlePacking", () => ({
  default: ({ data, sizeField }) => (
    <output>
      {data.children.map((v) => `${v.account}=${v[sizeField]}`).join(",")}
    </output>
  ),
}));
vi.mock(
  "next-common/components/detail/detailMultiTabs/votesBubbleViewTabs",
  () => ({ useVotesBubbleView: () => [view] }),
);
vi.mock("next-common/context/referenda/votes", () => ({
  useReferendaVotes: vi.fn(),
}));

const direct = { account: "alice", aye: true, votes: "2", isStandard: true };
const delegation = {
  account: "bob",
  target: "alice",
  isDelegating: true,
  aye: true,
  votes: "6",
};
const nay = { account: "carol", aye: false, votes: "7" };
const abstain = { account: "dan", isAbstain: true, votes: "1" };
const democracyVotes = deriveVotes([direct, delegation, nay]);
const flatVotes = {
  allAye: [direct, delegation],
  allNay: [nay],
  allAbstain: [abstain],
};
const nestedVotes = {
  allAye: [{ ...direct, totalVotes: "8" }],
  allNay: [{ ...nay, totalVotes: "7" }],
  allAbstain: [{ ...abstain, totalVotes: "1" }],
};
let host, root, chain, view;

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
  chain = "polkadot";
  view = "nested";
  useReferendaVotes.mockReset().mockReturnValue({
    flatVotes,
    nestedVotes,
    allNestedVotes: Object.values(nestedVotes).flat(),
    loading: false,
  });
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it.each(["polkadot", "kusama", "westend"])(
  "switches from delegate totals to individual OpenGov votes on %s",
  (network) => {
    chain = network;
    act(() => root.render(<OpenGovBubble />));
    expect(host.querySelector("output").textContent).toBe(
      "alice=8,carol=7,dan=1",
    );
    expect(host.textContent).toContain("AyeNayAbstain");
    expect(host.textContent.includes("Decentralized Voices 8 (50%)")).toBe(
      network !== "westend",
    );

    view = "flattened";
    act(() => root.render(<OpenGovBubble />));
    expect(host.querySelector("output").textContent).toBe(
      "carol=7,bob=6,alice=2,dan=1",
    );
    expect(host.textContent).not.toContain("Decentralized Voices");
  },
);

it("distinguishes loading from an empty vote result", () => {
  const empty = { allAye: [], allNay: [], allAbstain: [] };
  const groups = { flatVotes: empty, nestedVotes: empty, allNestedVotes: [] };
  useReferendaVotes.mockReturnValue({
    ...groups,
    loading: true,
    allVotes: null,
  });
  act(() => root.render(<OpenGovBubble />));
  expect(host.textContent).toContain("Loading");
  expect(host.textContent).not.toContain("No votes data");
  useReferendaVotes.mockReturnValue({
    ...groups,
    loading: false,
    allVotes: [],
  });
  act(() => root.render(<OpenGovBubble />));
  expect(host.textContent).toBe("No votes data");
});

it("shows Democracy vote totals and only Aye and Nay choices", () => {
  const render = () =>
    act(() =>
      root.render(
        <DemocracyVotesContext.Provider value={democracyVotes}>
          <DemocracyBubble />
        </DemocracyVotesContext.Provider>,
      ),
    );
  render();
  expect(host.querySelector("output").textContent).toBe("alice=8,carol=7");
  expect(host.querySelector("ul").textContent).toBe("AyeNay");
  expect(host.textContent).not.toContain("Decentralized Voices");
  expect(useReferendaVotes).not.toHaveBeenCalled();
  view = "flattened";
  render();
  expect(host.querySelector("output").textContent).toBe(
    "carol=7,bob=6,alice=2",
  );
});
