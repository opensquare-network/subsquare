import { useDepositTreasuryProposalsTab } from "next-common/components/myDeposits/treasury/proposals";
import { useDepositTreasuryBountiesTab } from "next-common/components/myDeposits/treasury/bounties";
import { useDepositTreasuryTipsTab } from "next-common/components/myDeposits/treasury/tips";
import { useChainSettings } from "next-common/context/chain";
import { sum } from "lodash-es";
import { getTreasuryMenu } from "next-common/utils/consts/menu/treasury";
import { useDepositSourcesContext } from "../context/depositSourcesContext";
import { DEPOSIT_QUERY_STATUS } from "next-common/hooks/deposits/useDepositQuery";

export default function useTreasuryDepositsData() {
  const {
    modules: { treasury },
  } = useChainSettings();
  const { treasury: treasuryQuery } = useDepositSourcesContext();

  const loadingQuery =
    treasuryQuery.status === DEPOSIT_QUERY_STATUS.IDLE ||
    treasuryQuery.status === DEPOSIT_QUERY_STATUS.LOADING;
  const ready = treasuryQuery.status === DEPOSIT_QUERY_STATUS.SUCCESS;
  const data = ready ? treasuryQuery.data : null;

  const proposalDeposits = loadingQuery ? null : data?.proposalDeposits ?? [];
  const bountyBonds = loadingQuery ? null : data?.bountyBonds ?? [];
  const bountyCuratorDeposits = loadingQuery
    ? null
    : data?.bountyCuratorDeposits ?? [];
  const tipDeposits = loadingQuery ? null : data?.tipDeposits ?? [];

  const proposals = useDepositTreasuryProposalsTab(proposalDeposits);
  const bounties = useDepositTreasuryBountiesTab(
    bountyBonds,
    bountyCuratorDeposits,
  );
  const hasTreasuryTips = !!treasury?.tips && !treasury?.tips?.archived;
  const tips = useDepositTreasuryTipsTab(tipDeposits);

  if (!treasury) {
    return null;
  }

  const menu = getTreasuryMenu();
  menu.pathname = menu.items[0].pathname;

  let activeCount = sum([proposals.activeCount, bounties.activeCount]);
  let loading = proposals.loading || bounties.loading;
  if (hasTreasuryTips) {
    activeCount += tips.activeCount;
    loading = loading || tips.loading;
  }

  const items = [proposals, bounties, tips];
  return {
    ...menu,
    activeCount,
    items,
    loading,
    error: treasuryQuery.status === DEPOSIT_QUERY_STATUS.ERROR,
    onRetry: treasuryQuery.retry,
  };
}
