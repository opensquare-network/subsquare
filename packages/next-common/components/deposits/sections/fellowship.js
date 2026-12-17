import { getFellowshipMenu } from "next-common/utils/consts/menu/fellowship";
import { useFellowshipTableItems } from "next-common/components/myDeposits/fellowship";
import { useChainSettings } from "next-common/context/chain";
import { useDepositSourcesContext } from "../context/depositSourcesContext";
import { DEPOSIT_QUERY_STATUS } from "next-common/hooks/deposits/useDepositQuery";

export default function useFellowshipDepositsData() {
  const {
    modules: { fellowship },
  } = useChainSettings();
  const { fellowship: fellowshipQuery } = useDepositSourcesContext();

  const ready = fellowshipQuery.status === DEPOSIT_QUERY_STATUS.SUCCESS;
  const submissionDeposits = ready
    ? fellowshipQuery.data?.submissionDeposits ?? []
    : [];
  const decisionDeposits = ready
    ? fellowshipQuery.data?.decisionDeposits ?? []
    : [];
  const activeCount = submissionDeposits.length + decisionDeposits.length;
  const loading =
    fellowshipQuery.status === DEPOSIT_QUERY_STATUS.IDLE ||
    fellowshipQuery.status === DEPOSIT_QUERY_STATUS.LOADING;
  const items = useFellowshipTableItems(submissionDeposits, decisionDeposits);

  if (!fellowship) {
    return null;
  }

  const menu = getFellowshipMenu();

  return {
    ...menu,
    activeCount,
    items,
    loading,
    error: fellowshipQuery.status === DEPOSIT_QUERY_STATUS.ERROR,
    onRetry: fellowshipQuery.retry,
  };
}
