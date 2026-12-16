import React from "react";
import { usePostOnChainData } from "next-common/context/post";
import Link from "next-common/components/link";
import Flex from "next-common/components/styled/flex";
import SymbolBalance from "next-common/components/values/symbolBalance";
import Copyable from "next-common/components/copyable";
import AddressUser from "next-common/components/user/addressUser";
import Proposal from "next-common/components/proposal";
import useBlockPreimage from "next-common/hooks/preimages/useBlockPreimage";
import RawCallProvider from "next-common/context/call/raw";
import { MigrationConditionalApiProvider } from "next-common/context/migration/conditionalApi";
import useMotionCapabilities from "next-common/hooks/motion/useMotionCapabilities";
import {
  getExternalProposalHash,
  getExternalProposalId,
} from "next-common/utils/democracy/proposal/id";

function ExternalCall({ preimage }) {
  const { hash } = preimage || {};
  const { preimage: call, isLoading } = useBlockPreimage(hash);

  return (
    <RawCallProvider call={call} isLoading={isLoading}>
      <Proposal key="call" call={preimage.call} preImageHash={preimage.hash} />
    </RawCallProvider>
  );
}

export function useCouncilMotionBusinessData() {
  const motion = usePostOnChainData();
  const { getTreasuryProposalLink } = useMotionCapabilities();

  const business = [];

  for (const proposal of motion.treasuryProposals ?? []) {
    business.push([
      [
        "Link to",
        <Link
          key="proposal-link"
          href={getTreasuryProposalLink(proposal.proposalIndex)}
        >{`Treasury Proposal #${proposal.proposalIndex}`}</Link>,
      ],
      [
        "Beneficiary",
        <Flex key="proposal-beneficiary">
          <AddressUser add={proposal.meta?.beneficiary} />
        </Flex>,
      ],
      [
        "Value",
        <SymbolBalance key="proposal-value" value={proposal.meta?.value} />,
      ],
      [
        "Bond",
        <SymbolBalance key="proposal-bond" value={proposal.meta?.bond} />,
      ],
    ]);
  }

  for (const bounty of motion.treasuryBounties ?? []) {
    const kvData = [];

    kvData.push([
      "Link to",
      <Link
        key="bounty-link"
        href={`/treasury/bounties/${bounty.bountyIndex}`}
      >{`Treasury Bounty #${bounty.bountyIndex}`}</Link>,
    ]);

    const metadata = bounty.meta ? Object.entries(bounty.meta) : [];
    metadata.forEach((item) => {
      switch (item[0]) {
        case "proposer":
        case "beneficiary":
          kvData.push([
            <span key="bounty-beneficiary-text" className="capitalize">
              {item[0]}
            </span>,
            <Flex key="bounty-beneficiary-value">
              <AddressUser add={item[1]} />
            </Flex>,
          ]);
          break;
        case "value":
        case "bond":
          kvData.push([
            <span key="bounty-bond-text" className="capitalize">
              {item[0]}
            </span>,
            <SymbolBalance key="bounty-bond-value" value={item[1]} />,
          ]);
          break;
      }
    });

    business.push(kvData);
  }

  function addExternal(external, includeCall) {
    const id = getExternalProposalId(external);
    const hash = getExternalProposalHash(external);
    if (!id || typeof hash !== "string") return;
    const rows = [
      [
        "Link to",
        <Link
          key="external-link"
          href={`/democracy/externals/${id}`}
        >{`Democracy External #${hash.slice(0, 6)}`}</Link>,
      ],
      ["Hash", <Copyable key="hash">{hash}</Copyable>],
      ["Threshold", external.voteThreshold],
    ];

    if (includeCall && external.preImage?.call) {
      rows.push([
        <MigrationConditionalApiProvider key="call" indexer={external.indexer}>
          <ExternalCall preimage={external?.preImage} />
        </MigrationConditionalApiProvider>,
      ]);
    }
    business.push(rows);
  }

  for (const external of motion.externalProposals ?? []) {
    addExternal(external, true);
  }
  for (const external of motion.operateExternals ?? []) {
    addExternal(external, false);
  }

  return business;
}
