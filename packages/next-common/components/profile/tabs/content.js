import React from "react";
import dynamic from "next/dynamic";
import Posted from "../posted";
import VotingHistory from "../votingHistory";
import ProfileMultisigs from "../multisigs";
import ProfileDelegation from "../delegation";
import ProfileDeposits from "../deposits";
import ProfileTransfers from "../transfers";
import ProfileIdentity from "../identity";
import { usePathname } from "next/navigation";
import { usePageProps } from "next-common/context/page";
import { tryConvertToEvmAddress } from "next-common/utils/mixedChainUtil";
import ProfileFellowship from "../fellowship";
import ProfileProxy from "../proxy";
import ProfileTreasury from "../treasury";
import CollectivesProvider from "next-common/context/collectives/collectives";
import ProfileAssets from "next-common/components/profile/assets";
import ProfileNfts from "next-common/components/profile/nfts";
import ProfileForeignAssets from "next-common/components/profile/foreignAssets";
import ProfileVesting from "next-common/components/profile/vesting";
import ProfileStaking from "next-common/components/profile/staking";
import ProfileCrossChain from "next-common/components/profile/crossChain";
import isHydradx from "next-common/utils/isHydradx";

const ProfileHydrationAssets = dynamic(
  () => import("next-common/components/profile/hydrationAssets"),
  { ssr: false },
);

const ProfileHydrationAssetsTab = dynamic(
  () => import("next-common/components/profile/hydrationAssets/assetsTab"),
  { ssr: false },
);

export default function useProfileTabContent({ postListByCategory } = {}) {
  const { id } = usePageProps();
  const pathname = usePathname();

  const maybeEvmAddress = tryConvertToEvmAddress(id);

  if (pathname.startsWith(`/user/${maybeEvmAddress}/votes`)) {
    return <VotingHistory />;
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/deposits`)) {
    return <ProfileDeposits />;
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/multisigs`)) {
    return <ProfileMultisigs />;
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/delegation`)) {
    return <ProfileDelegation />;
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/transfers`)) {
    return <ProfileTransfers />;
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/cross-chain`)) {
    return <ProfileCrossChain />;
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/identity`)) {
    return <ProfileIdentity />;
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/assets`)) {
    if (isHydradx()) {
      return <ProfileHydrationAssetsTab />;
    }

    return (
      <div className="flex flex-col gap-[16px]">
        <ProfileAssets />
        <ProfileForeignAssets />
        <ProfileNfts />
        <ProfileHydrationAssets />
      </div>
    );
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/vesting`)) {
    return <ProfileVesting />;
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/fellowship`)) {
    return (
      <CollectivesProvider section="fellowship">
        <ProfileFellowship />
      </CollectivesProvider>
    );
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/ambassador`)) {
    return (
      <CollectivesProvider section="ambassador">
        <ProfileFellowship />
      </CollectivesProvider>
    );
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/posted`)) {
    return <Posted postListByCategory={postListByCategory} />;
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/proxies`)) {
    return <ProfileProxy />;
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/treasury`)) {
    return <ProfileTreasury />;
  } else if (pathname.startsWith(`/user/${maybeEvmAddress}/staking`)) {
    return <ProfileStaking />;
  }

  return <Posted postListByCategory={postListByCategory} />;
}
