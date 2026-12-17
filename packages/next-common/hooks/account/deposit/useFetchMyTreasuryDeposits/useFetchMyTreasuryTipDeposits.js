import BigNumber from "bignumber.js";
import { isSameAddress } from "next-common/utils";

export async function queryAddressDeposits(api, address) {
  const entries = await api.query.tips.tips.entries();
  return entries.reduce((result, [storageKey, optionalStorage]) => {
    if (!optionalStorage.isSome) {
      return result;
    }

    const hash = storageKey.args[0].toString();
    const storage = optionalStorage.unwrap();
    const finder = storage.finder.toString();
    const deposit = storage.deposit.toString();
    if (new BigNumber(deposit).lte(0) || !isSameAddress(finder, address)) {
      return result;
    }

    return [
      ...result,
      {
        hash,
        deposit,
      },
    ];
  }, []);
}
