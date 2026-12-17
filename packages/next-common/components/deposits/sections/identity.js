import { getIdentityDepositData } from "next-common/utils/deposit/identity";
import { useDepositSourcesContext } from "../context/depositSourcesContext";
import { DEPOSIT_QUERY_STATUS } from "next-common/hooks/deposits/useDepositQuery";

export default function useIdentityDepositsData() {
  const { identity, address } = useDepositSourcesContext();

  if (identity.status === DEPOSIT_QUERY_STATUS.SUCCESS && identity.data) {
    return identity.data;
  }

  return getIdentityDepositData(address, "", null, null, null);
}
