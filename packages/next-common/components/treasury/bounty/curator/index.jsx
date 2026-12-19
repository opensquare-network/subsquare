import { SecondaryCardDetail } from "next-common/components/styled/containers/secondaryCard";
import { useCurator } from "next-common/context/treasury/bounties";
import { useChain } from "next-common/context/chain";
import { memo } from "react";
import CuratorTitle from "./curatorTitle";
import AccountSection from "./accountSection";

const CuratorContent = memo(function CuratorContent({ address }) {
  return (
    <SecondaryCardDetail>
      <CuratorTitle address={address} />
      <AccountSection address={address} isCurator />
    </SecondaryCardDetail>
  );
});

function BountySidebarCurator() {
  const curator = useCurator();
  const chain = useChain();

  if (!curator) {
    return null;
  }

  return <CuratorContent key={`${chain}:${curator}`} address={curator} />;
}

export default BountySidebarCurator;
