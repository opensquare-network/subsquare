import BigNumber from "bignumber.js";
import useConditionalSubStorage from "next-common/hooks/common/useConditionalSubStorage";

export async function querySystemAccountBalance(api, address) {
  const account = await api.query.system.account(address);
  return new BigNumber(account.data.free.toJSON())
    .plus(account.data.reserved.toJSON())
    .toString();
}

export async function querySystemAccountBalanceWithPapi(papi, address) {
  const account = await papi.query.System.Account.getValue(address);
  return new BigNumber(account?.data?.free?.toString?.() || 0)
    .plus(account?.data?.reserved?.toString?.() || 0)
    .toString();
}

export default function useAddressBalance(api, address) {
  const { result, loading } = useConditionalSubStorage(
    "system",
    "account",
    [address],
    { api },
  );
  const balance = new BigNumber(result?.data?.free?.toJSON() || 0)
    .plus(result?.data?.reserved?.toJSON() || 0)
    .toString();

  return [balance, loading, result?.data?.toJSON()];
}
