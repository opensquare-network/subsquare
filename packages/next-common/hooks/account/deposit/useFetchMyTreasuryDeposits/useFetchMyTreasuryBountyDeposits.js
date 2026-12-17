import BigNumber from "bignumber.js";
import { isSameAddress } from "next-common/utils";

export async function queryAddressDeposits(api, address) {
  const entries = await api.query.bounties.bounties.entries();
  return entries.reduce(
    (result, [storageKey, optionalStorage]) => {
      const { bonds, curatorDeposits } = result;
      if (!optionalStorage.isSome) {
        return result;
      }

      const proposalIndex = storageKey.args[0].toNumber();
      const storage = optionalStorage.unwrap();
      const proposer = storage.proposer.toString();
      const bond = storage.bond.toString();
      const status = storage.status;
      const value = storage.value.toString();
      const curatorDeposit = storage.curatorDeposit.toString();
      if (
        status.isProposed &&
        new BigNumber(bond).gt(0) &&
        isSameAddress(proposer, address)
      ) {
        bonds.push({
          proposalIndex,
          bond,
          value,
        });
      }

      if (!status.isActive && !status.isPendingPayout) {
        return result;
      }

      if (status.isActive) {
        const curator = status.asActive.curator.toString();
        if (
          isSameAddress(curator, address) &&
          new BigNumber(curatorDeposit).gt(0)
        ) {
          curatorDeposits.push({
            proposalIndex,
            curatorDeposit,
            value,
          });
        }
      } else if (status.isPendingPayout) {
        const curator = status.asPendingPayout.curator.toString();
        if (
          isSameAddress(curator, address) &&
          new BigNumber(curatorDeposit).gt(0)
        ) {
          curatorDeposits.push({
            proposalIndex,
            curatorDeposit,
            value,
          });
        }
      }

      return { bonds, curatorDeposits };
    },
    { bonds: [], curatorDeposits: [] },
  );
}
