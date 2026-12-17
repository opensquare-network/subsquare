import BigNumber from "bignumber.js";
import { isSameAddress } from "next-common/utils";

export async function queryAddressDeposits(api, address) {
  const proposalsQuery = api?.query?.treasury?.proposals;
  if (!proposalsQuery) {
    return [];
  }

  const entries = await proposalsQuery.entries();
  return entries.reduce((result, [storageKey, optionalStorage]) => {
    if (!optionalStorage.isSome) {
      return result;
    }

    const proposalIndex = storageKey.args[0].toNumber();
    const storage = optionalStorage.unwrap();
    const bond = storage.bond.toString();
    const proposer = storage.proposer.toString();
    if (new BigNumber(bond).lte(0) || !isSameAddress(proposer, address)) {
      return result;
    }

    return [
      ...result,
      {
        proposalIndex,
        bond,
        value: storage.value.toString(),
      },
    ];
  }, []);
}
