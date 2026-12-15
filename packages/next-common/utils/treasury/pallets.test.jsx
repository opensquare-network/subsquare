import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  TreasuryProvider,
  useTreasuryPallet,
  useTreasuryPapiPallet,
} from "next-common/context/treasury";
import getProposalIndexer from "next-common/sima/utils/getProposalIndexer";
import treasuryPallets from "./pallets";

function PalletNames() {
  const pallet = useTreasuryPallet();
  const papi = useTreasuryPapiPallet();
  return `${pallet}/${papi}`;
}

it.each([
  [undefined, "treasury/Treasury"],
  [treasuryPallets.community, "communityTreasury/CommunityTreasury"],
  [treasuryPallets.fellowship, "fellowshipTreasury/FellowshipTreasury"],
])("resolves the transaction and PAPI names for %s", (pallet, expected) => {
  const names = renderToStaticMarkup(
    <TreasuryProvider pallet={pallet}>
      <PalletNames />
    </TreasuryProvider>,
  );
  expect(names).toBe(expected);
});

it.each([
  ["treasuryProposal", "treasury", "proposals"],
  ["communityTreasuryProposal", "communityTreasury", "proposals"],
  ["treasurySpend", "treasury", "spends"],
  ["fellowshipTreasurySpend", "fellowshipTreasury", "spends"],
])("preserves the Sima indexer for %s", (postType, pallet, object) => {
  const refToPost = {
    postType,
    indexer: { blockHeight: 42 },
    proposalIndex: 0,
    index: 0,
  };
  expect(getProposalIndexer({ refToPost })).toEqual({
    pallet,
    object,
    id: 0,
    proposed_height: 42,
  });
});
