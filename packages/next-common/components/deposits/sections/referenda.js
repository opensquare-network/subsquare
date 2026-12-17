import { getReferendaMenu } from "next-common/utils/consts/menu/referenda";
import { useReferendaTableItems } from "next-common/components/myDeposits/referenda";
import { useChainSettings } from "next-common/context/chain";
import { useDepositSourcesContext } from "../context/depositSourcesContext";
import { DEPOSIT_QUERY_STATUS } from "next-common/hooks/deposits/useDepositQuery";

export default function useReferendaDepositsData() {
  const {
    modules: { referenda },
  } = useChainSettings();
  const { referenda: referendaQuery } = useDepositSourcesContext();

  const ready = referendaQuery.status === DEPOSIT_QUERY_STATUS.SUCCESS;
  const submissionDeposits = ready
    ? referendaQuery.data?.submissionDeposits ?? []
    : [];
  const decisionDeposits = ready
    ? referendaQuery.data?.decisionDeposits ?? []
    : [];
  const activeCount = submissionDeposits.length + decisionDeposits.length;
  const loading =
    referendaQuery.status === DEPOSIT_QUERY_STATUS.IDLE ||
    referendaQuery.status === DEPOSIT_QUERY_STATUS.LOADING;
  const items = useReferendaTableItems(submissionDeposits, decisionDeposits);

  if (!referenda) {
    return null;
  }

  const menu = getReferendaMenu();

  return {
    ...menu,
    activeCount,
    loading,
    error: referendaQuery.status === DEPOSIT_QUERY_STATUS.ERROR,
    onRetry: referendaQuery.retry,
    items,
  };
}
