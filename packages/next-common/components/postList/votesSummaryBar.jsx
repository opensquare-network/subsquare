import React from "react";
import { identity } from "lodash-es";
import { useChainSettings } from "next-common/context/chain";
import PostVotesSummary from "./common/votesSummary";

export function TokenVotesSummary({ tally, blockHeight }) {
  const { symbol, decimals } = useChainSettings(blockHeight);
  return <PostVotesSummary tally={tally} symbol={symbol} decimals={decimals} />;
}

export function VoteCountSummary({ tally }) {
  return <PostVotesSummary tally={tally} formatValue={identity} />;
}
