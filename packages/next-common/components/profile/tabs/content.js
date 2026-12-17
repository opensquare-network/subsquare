import React from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { usePageProps } from "next-common/context/page";
import { tryConvertToEvmAddress } from "next-common/utils/mixedChainUtil";
import CollectivesProvider from "next-common/context/collectives/collectives";
import isHydradx from "next-common/utils/isHydradx";
import Loading from "next-common/components/loading";

function ProfileTabLoading() {
  return (
    <div className="flex justify-center py-6">
      <Loading size={20} />
    </div>
  );
}

const Posted = dynamic(() => import("../posted"), {
  loading: ProfileTabLoading,
});
const VotingHistory = dynamic(() => import("../votingHistory"), {
  loading: ProfileTabLoading,
});
const ProfileMultisigs = dynamic(() => import("../multisigs"), {
  loading: ProfileTabLoading,
});
const ProfileDelegation = dynamic(() => import("../delegation"), {
  loading: ProfileTabLoading,
});
const ProfileDeposits = dynamic(() => import("../deposits"), {
  loading: ProfileTabLoading,
});
const ProfileTransfers = dynamic(() => import("../transfers"), {
  loading: ProfileTabLoading,
});
const ProfileIdentity = dynamic(() => import("../identity"), {
  loading: ProfileTabLoading,
});
const ProfileFellowship = dynamic(() => import("../fellowship"), {
  loading: ProfileTabLoading,
});
const ProfileProxy = dynamic(() => import("../proxy"), {
  loading: ProfileTabLoading,
});
const ProfileTreasury = dynamic(() => import("../treasury"), {
  loading: ProfileTabLoading,
});
const ProfileAssets = dynamic(() => import("../assets"), {
  loading: ProfileTabLoading,
});
const ProfileNfts = dynamic(() => import("../nfts"), {
  loading: ProfileTabLoading,
});
const ProfileForeignAssets = dynamic(() => import("../foreignAssets"), {
  loading: ProfileTabLoading,
});
const ProfileVesting = dynamic(() => import("../vesting"), {
  loading: ProfileTabLoading,
});
const ProfileStaking = dynamic(() => import("../staking"), {
  loading: ProfileTabLoading,
});
const ProfileCrossChain = dynamic(() => import("../crossChain"), {
  loading: ProfileTabLoading,
});

const ProfileHydrationAssets = dynamic(
  () => import("next-common/components/profile/hydrationAssets"),
  { ssr: false, loading: ProfileTabLoading },
);

const ProfileHydrationAssetsTab = dynamic(
  () => import("next-common/components/profile/hydrationAssets/assetsTab"),
  { ssr: false, loading: ProfileTabLoading },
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
