import BigNumber from "bignumber.js";
import useBestBountyStorage from "next-common/hooks/treasury/bounty/useBestBountyStorage";

export default function useSubAddressBalanceWithPapi(address) {
  const account = useBestBountyStorage("System", "Account", address || null);
  const { free, reserved } = account?.data ?? {};
  const balance =
    free == null || reserved == null
      ? null
      : new BigNumber(free).plus(reserved).toString();
  return { balance, isLoading: balance == null };
}
