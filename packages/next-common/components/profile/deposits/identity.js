import { getIdentityDepositData } from "next-common/hooks/useMyIdentityDeposit";
import { useProfileDeposits } from "./context/profileDepositsContext";
import { DEPOSIT_QUERY_STATUS } from "./context/useProfileDepositQuery";

export default function useProfileIdentityDepositsData() {
  const { identity, address } = useProfileDeposits();

  if (identity.status === DEPOSIT_QUERY_STATUS.SUCCESS && identity.data) {
    return identity.data;
  }

  return getIdentityDepositData(address, "", null, null, null);
}
