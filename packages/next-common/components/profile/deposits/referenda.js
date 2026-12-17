import { getReferendaMenu } from "next-common/utils/consts/menu/referenda";
import { useReferendaTableItems } from "next-common/components/myDeposits/referenda";
import { useChainSettings } from "next-common/context/chain";
import { useProfileDeposits } from "./context/profileDepositsContext";
import { DEPOSIT_QUERY_STATUS } from "./context/useProfileDepositQuery";

export default function useProfileReferendaDepositsData() {
  const {
    modules: { referenda },
  } = useChainSettings();
  const { referenda: referendaQuery } = useProfileDeposits();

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
