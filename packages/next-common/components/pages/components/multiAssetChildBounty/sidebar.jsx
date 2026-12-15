import { RightBarWrapper } from "next-common/components/layout/sidebar/rightBarWrapper";
import { useOnchainData } from "next-common/context/post";
import BountySidebarCurator from "next-common/components/treasury/bounty/curator";
import { CuratorProvider } from "next-common/context/treasury/bounties";
import { SecondaryCardDetail } from "next-common/components/styled/containers/secondaryCard";
import { Value } from "next-common/components/referenda/tally/styled";
import { InfoUser, SystemCoins } from "@osn/icons/subsquare";
import { useChainSettings } from "next-common/context/chain";
import { toPrecision } from "next-common/utils";
import ValueDisplay from "next-common/components/valueDisplay";
import { getAssetInfoFromAssetKind } from "next-common/utils/treasury/multiAssetBounty/assetKind";
import MultiAssetChildBountyMeta from "next-common/components/treasury/multiAssetChildBounty/metadata";
import useAssetBalance from "next-common/hooks/treasury/useAssetBalance";
import {
  CardDetailTitle,
  CardDetailRow,
  CopyableAddress,
} from "next-common/components/treasury/bounty/balance";
import { useMemo } from "react";
import MultiAssetChildBountyProposeCurator from "next-common/components/treasury/multiAssetChildBounty/proposeCurator";
import MultiAssetChildBountyAcceptCurator from "next-common/components/treasury/multiAssetChildBounty/acceptCurator";
import MultiAssetChildBountyAward from "next-common/components/treasury/multiAssetChildBounty/award";
import MultiAssetChildBountyCloseBounty from "next-common/components/treasury/multiAssetChildBounty/closeBounty";
import MultiAssetChildBountyPaymentAction from "next-common/components/treasury/multiAssetChildBounty/paymentAction";
import SplitMoreContent from "next-common/components/splitMoreContent";
import UnassignCurator from "next-common/components/treasury/multiAssetBounty/unassignCurator";
import useIsChildBountyFinished from "next-common/hooks/treasury/bounty/useIsChildBountyFinished";

function MultiAssetChildBountySidebarBalance() {
  const { address, assetKind } = useOnchainData();
  const { decimals: chainDecimals, symbol: chainSymbol } = useChainSettings();
  const assetInfo = useMemo(() => {
    return getAssetInfoFromAssetKind(assetKind, chainDecimals, chainSymbol);
  }, [assetKind, chainDecimals, chainSymbol]);
  const { symbol, decimals } = assetInfo;
  const { balance, loading } = useAssetBalance(address, assetInfo);

  if (!address) {
    return null;
  }

  return (
    <SecondaryCardDetail>
      <CardDetailTitle title="Balance" />
      <CardDetailRow
        icon={<SystemCoins />}
        title="Balance"
        isLoading={loading}
        value={
          <span className="text-textPrimary">
            <ValueDisplay
              value={toPrecision(balance ?? 0, decimals)}
              symbol={symbol}
            />
          </span>
        }
      />
      <CardDetailRow
        icon={<InfoUser />}
        title="Address"
        value={
          <Value>
            <CopyableAddress address={address} />
          </Value>
        }
      />
    </SecondaryCardDetail>
  );
}

function MultiAssetChildBountySidebar() {
  const { address, curator, beneficiary } = useOnchainData();
  const finished = useIsChildBountyFinished();

  if (!address && !curator && !beneficiary) {
    return null;
  }

  return (
    <RightBarWrapper>
      <MultiAssetChildBountySidebarBalance />
      <MultiAssetChildBountyMeta />
      <CuratorProvider curator={curator}>
        <BountySidebarCurator />
      </CuratorProvider>

      {!finished && (
        <SplitMoreContent
          more={
            <>
              <MultiAssetChildBountyCloseBounty />
              <UnassignCurator isChild phase="Active" />
              <UnassignCurator isChild phase="Active" remove />
            </>
          }
        >
          <MultiAssetChildBountyProposeCurator />
          <MultiAssetChildBountyAcceptCurator />
          <UnassignCurator isChild phase="Funded" />
          <UnassignCurator isChild phase="Funded" remove />
          <MultiAssetChildBountyAward />
          <MultiAssetChildBountyPaymentAction />
        </SplitMoreContent>
      )}
    </RightBarWrapper>
  );
}

export default MultiAssetChildBountySidebar;
