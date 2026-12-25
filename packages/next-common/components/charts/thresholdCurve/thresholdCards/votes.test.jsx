import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import ThresholdVotesCard from "./votes";

vi.mock("./styled", () => ({
  ThresholdInfo: "div",
  ThresholdInfoLabel: "span",
  ThresholdInfoValue: "span",
}));
vi.mock("@osn/icons/subsquare", () => ({
  SystemVoteAye: () => null,
  SystemVoteNay: () => null,
}));
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value, symbol }) => `${value} ${symbol}`,
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ decimals: 0, symbol: "DOT" }),
}));
vi.mock("next-common/utils", () => ({ toPrecision: (value) => value }));
vi.mock("next-common/hooks/referenda/useReferendumInfo", () => ({
  useReferendumTally: () => ({ ayes: 120, nays: 30 }),
}));
vi.mock("next-common/context/referenda/votes", () => ({
  useReferendaVotes: () => ({ flatVotes }),
}));

let flatVotes;

afterEach(() => vi.unstubAllGlobals());

it.each([
  [{ allAye: [], allNay: [], allAbstain: [] }, "Aye(0)120 DOTNay(0)30 DOT"],
  [
    {
      allAye: [{ aye: true }, { aye: true, isDelegating: true }],
      allNay: [{ aye: false }],
      allAbstain: [{ isAbstain: true }],
    },
    "Aye(2)120 DOTNay(1)30 DOT",
  ],
])(
  "shows individual vote counts beside on-chain totals for %j",
  (votes, expected) => {
    vi.stubGlobal("React", React);
    flatVotes = votes;
    const markup = renderToStaticMarkup(<ThresholdVotesCard />);
    expect(markup.replace(/<[^>]+>/g, "")).toBe(expected);
  },
);
