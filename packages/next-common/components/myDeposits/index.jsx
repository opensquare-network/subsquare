import AccountSubTabs from "next-common/components/overview/account/subTabs";
import { useChainSettings } from "next-common/context/chain";
import useReferendaDepositsData from "next-common/components/deposits/sections/referenda";
import useFellowshipDepositsData from "next-common/components/deposits/sections/fellowship";
import useDemocracyDepositsData from "next-common/components/deposits/sections/democracy";
import useTreasuryDepositsData from "next-common/components/deposits/sections/treasury";
import useIdentityDepositsData from "next-common/components/deposits/sections/identity";
import usePreimageDepositsData from "next-common/components/deposits/sections/preimage";
import DepositTemplate from "./depositTemplate";
import MyDepositPreimages from "./preimages";
import { isNil, partition } from "lodash-es";
import IdentityDeposit from "./identity";
import { useMemo } from "react";
import WithPallet from "../common/withPallet";
import { usePathname } from "next/navigation";
import ProfileProxyDeposits from "next-common/components/profile/deposits/proxy";
import MyProxyDeposits, { useMyProxyDeposits } from "./proxy";

export function useDepositSections(
  referenda,
  fellowship,
  democracy,
  treasury,
  identity,
  preimageDeposits,
  proxyDeposits,
) {
  const chainSettings = useChainSettings();
  const pathname = usePathname();
  const isProfilePage = pathname.startsWith("/user");
  const isAccountPage = pathname.startsWith("/account");

  return useMemo(() => {
    const {
      modules: {
        referenda: hasReferenda,
        fellowship: hasFellowship,
        democracy: hasDemocracy,
        treasury: treasurySettings,
        proxy,
      },
    } = chainSettings;

    const hasDemocracyModule = hasDemocracy && !hasDemocracy?.archived;

    const { proposals, bounties, childBounties, tips } = treasurySettings;
    const hasTreasury = proposals || bounties || childBounties || tips === true;

    const hasProfileProxyDeposits = proxy && isProfilePage;
    const hasMyProxyDeposits = proxy && isAccountPage;

    const preimages = Array.isArray(preimageDeposits)
      ? {
          deposits: preimageDeposits,
          total: preimageDeposits?.length || 0,
          loading: isNil(preimageDeposits),
        }
      : preimageDeposits ?? {
          deposits: null,
          total: 0,
          loading: true,
        };

    const sections = [
      hasReferenda && {
        activeCount: referenda.activeCount,
        content: <DepositTemplate key="referenda" {...referenda} />,
      },
      hasFellowship && {
        activeCount: fellowship.activeCount,
        content: <DepositTemplate key="fellowship" {...fellowship} />,
      },
      hasDemocracyModule && {
        activeCount: democracy.activeCount,
        content: <DepositTemplate key="democracy" {...democracy} />,
      },
      hasTreasury && {
        activeCount: treasury.activeCount,
        content: <DepositTemplate key="treasury" {...treasury} />,
      },
      {
        activeCount: preimages.total || 0,
        content: <MyDepositPreimages key="preimages" {...preimages} />,
      },
      {
        activeCount: identity?.depositsCount || 0,
        content: (
          <WithPallet key="identity" pallet="identity">
            <IdentityDeposit deposits={identity} />
          </WithPallet>
        ),
      },
      hasProfileProxyDeposits && {
        activeCount: proxyDeposits?.total,
        content: <ProfileProxyDeposits key="proxy" deposits={proxyDeposits} />,
      },
      hasMyProxyDeposits && {
        activeCount: proxyDeposits?.total,
        content: <MyProxyDeposits key="myProxy" deposits={proxyDeposits} />,
      },
    ].filter(Boolean);

    return partition(sections, (section) => section.activeCount > 0);
  }, [
    referenda,
    fellowship,
    democracy,
    treasury,
    identity,
    preimageDeposits,
    proxyDeposits,
    isProfilePage,
    isAccountPage,
    chainSettings,
  ]);
}

export default function MyDeposits() {
  const referenda = useReferendaDepositsData();
  const fellowship = useFellowshipDepositsData();
  const democracy = useDemocracyDepositsData();
  const treasury = useTreasuryDepositsData();
  const identity = useIdentityDepositsData();
  const preimageDeposits = usePreimageDepositsData();
  const proxyDeposits = useMyProxyDeposits();

  const [activeSections, nonActiveSections] = useDepositSections(
    referenda,
    fellowship,
    democracy,
    treasury,
    identity,
    preimageDeposits,
    proxyDeposits,
  );

  return (
    <div className="space-y-6">
      <AccountSubTabs className="mx-6" />

      <div className="space-y-6">
        {activeSections.map((section) => section.content)}
        {nonActiveSections.map((section) => section.content)}
      </div>
    </div>
  );
}
