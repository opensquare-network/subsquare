// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import OpenGovBubble from "../../gov2/referendum/votesBubble";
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
}));
vi.mock("./bubbleContent", () => ({ default: () => null }));
vi.mock("./DVBubbleLegend", () => ({ default: () => "Decentralized Voices" }));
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
vi.mock("react-redux", () => ({
  useSelector: (select) => select({ referendaVotes, democracyVotes }),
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
const democracyVotes = { allVotes: [direct, delegation, nay] };
let host, root, chain, view, referendaVotes;

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
  chain = "polkadot";
  view = "nested";
  referendaVotes = { allVotes: [direct, delegation, nay, abstain] };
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
    expect(host.textContent.includes("Decentralized Voices")).toBe(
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
  referendaVotes = { loading: true, allVotes: null };
  act(() => root.render(<OpenGovBubble />));
  expect(host.textContent).toContain("Loading");
  expect(host.textContent).not.toContain("No votes data");
  referendaVotes = { loading: false, allVotes: [] };
  act(() => root.render(<OpenGovBubble />));
  expect(host.textContent).toBe("No votes data");
});

it("shows Democracy vote totals and only Aye and Nay choices", () => {
  act(() => root.render(<DemocracyBubble />));
  expect(host.querySelector("output").textContent).toBe("alice=8,carol=7");
  expect(host.querySelector("ul").textContent).toBe("AyeNay");
});
