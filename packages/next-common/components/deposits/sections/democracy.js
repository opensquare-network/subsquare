import { getDemocracyMenu } from "next-common/utils/consts/menu/democracy";
import { useDemocracyTableItems } from "next-common/components/myDeposits/democracy";
import { useChainSettings } from "next-common/context/chain";
import { useDepositSourcesContext } from "../context/depositSourcesContext";
import { DEPOSIT_QUERY_STATUS } from "next-common/hooks/deposits/useDepositQuery";

export default function useDemocracyDepositsData() {
  const {
    modules: { democracy },
  } = useChainSettings();
  const { democracy: democracyQuery } = useDepositSourcesContext();

  const ready = democracyQuery.status === DEPOSIT_QUERY_STATUS.SUCCESS;
  const deposits = ready ? democracyQuery.data ?? [] : [];
  const loading =
    democracyQuery.status === DEPOSIT_QUERY_STATUS.IDLE ||
    democracyQuery.status === DEPOSIT_QUERY_STATUS.LOADING;
  const items = useDemocracyTableItems(deposits);

  if (!democracy) {
    return null;
  }

  const menu = getDemocracyMenu();
  menu.pathname = menu.items[0].pathname;

  return {
    ...menu,
    activeCount: deposits.length,
    items,
    loading,
    error: democracyQuery.status === DEPOSIT_QUERY_STATUS.ERROR,
    onRetry: democracyQuery.retry,
  };
}
