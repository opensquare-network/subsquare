import React from "react";
import Link from "next-common/components/link";
import Copyable from "next-common/components/copyable";
import AddressUser from "next-common/components/user/addressUser";
import SymbolBalance from "next-common/components/values/symbolBalance";
import { getMotionStateArgs } from "next-common/utils/collective/result";

export default function getTechCommBusiness(motion) {
  const business = [];
  const data = motion.onchainData;
  const state = data?.state ?? motion.state;
  const hash = motion.proposalHash ?? data?.proposalHash;
  // Kintsugi and Interlay have no external proposal detail route.
  if (hash && getMotionStateArgs(state, data?.timeline)?.isOk) {
    business.push([
      ["External proposal", <Copyable key="external-hash">{hash}</Copyable>],
    ]);
  }
  const meta = motion.treasuryProposal?.meta;
  const index =
    motion.treasuryProposalIndex ?? motion.treasuryProposal?.proposalIndex;
  if (meta && index != null) {
    business.push([
      [
        "Link to",
        <Link
          key="treasury-link-to"
          href={`/treasury/proposals/${index}`}
        >{`Treasury Proposal #${index}`}</Link>,
      ],
      ["Beneficiary", <AddressUser key="beneficiary" add={meta.beneficiary} />],
      ["Value", <SymbolBalance key="value" value={meta.value} />],
      ["Bond", <SymbolBalance key="bond" value={meta.bond} />],
    ]);
  }
  for (const proposal of data?.publicProposals ?? []) {
    if (proposal?.proposalIndex == null) continue;
    business.push([
      [
        "Link to",
        <Link
          key="link-to"
          href={`/democracy/proposals/${proposal.proposalIndex}`}
        >{`Democracy Public Proposal #${proposal.proposalIndex}`}</Link>,
      ],
      ["Hash", <Copyable key="hash">{proposal.hash}</Copyable>],
      ["Proposer", <AddressUser key="proposer" add={proposal.proposer} />],
    ]);
  }
  return business;
}
