import { useOnchainData } from "next-common/context/post";
import KvList from "../listInfo/kvList";
import Proposal from "../proposal";
import Copyable from "../copyable";

export default function DemocracyPublicProposalCall({
  call,
  shorten,
  proposalIndex,
  referendumIndex,
}) {
  const onchainData = useOnchainData();
  const preImageHash = onchainData.preImage?.hash;

  const data = [
    ["Hash", <Copyable key="hash">{onchainData?.hash}</Copyable>],
    [
      <Proposal
        key={"call"}
        call={call}
        preImageHash={preImageHash}
        shorten={shorten}
        proposalIndex={proposalIndex}
        referendumIndex={referendumIndex}
      />,
    ],
  ];
  return <KvList data={data} />;
}
