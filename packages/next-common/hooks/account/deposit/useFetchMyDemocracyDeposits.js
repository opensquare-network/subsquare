import { isSameAddress } from "next-common/utils";

export async function queryAddressDeposits(api, address) {
  const entries = await api.query.democracy.depositOf.entries();
  return entries.reduce((result, [storageKey, optionalStorage]) => {
    const proposalIndex = storageKey.args[0].toNumber();
    if (!optionalStorage.isSome) {
      return result;
    }

    const storage = optionalStorage.unwrap();
    const rawDepositors = storage[0];
    const depositors = rawDepositors.map((i) => i.toString());
    const eachDepositValue = storage[1].toString();
    const depositCount = depositors.filter((depositor) =>
      isSameAddress(depositor, address),
    ).length;

    if (depositCount > 0) {
      return [
        ...result,
        {
          proposalIndex,
          depositCount,
          eachDepositValue,
        },
      ];
    } else {
      return result;
    }
  }, []);
}
