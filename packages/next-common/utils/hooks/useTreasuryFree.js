import { useMemo } from "react";
import { useChain } from "next-common/context/chain";
import { useTreasuryPallet } from "next-common/context/treasury";
import {
  deriveTreasuryAccount,
  fixedTreasuryAccounts,
} from "next-common/utils/treasury/account";
import useTreasuryQuery from "./useTreasuryQuery";

function getTreasuryAccount(api, chain, pallet) {
  const fixed = fixedTreasuryAccounts[chain];
  if (fixed || !api) {
    return fixed;
  }

  try {
    const palletId = api.consts?.[pallet]?.palletId?.toU8a(true);
    return deriveTreasuryAccount(chain, palletId);
  } catch {
    // A failed decode must not fall back to a different treasury.
    return undefined;
  }
}

function useTreasurySource(api) {
  const chain = useChain();
  const pallet = useTreasuryPallet();
  return useMemo(
    () => ({
      api,
      treasuryAccount: getTreasuryAccount(api, chain, pallet),
    }),
    [api, chain, pallet],
  );
}

export function useTreasuryAccount(api) {
  return useTreasurySource(api).treasuryAccount;
}

async function readFree({ api, treasuryAccount }) {
  const account = await api.query.system.account(treasuryAccount);
  return account ? account.data.free.toString() : "0";
}

export default function useTreasuryFree(api) {
  const source = useTreasurySource(api);
  const { treasuryAccount } = source;
  const balance = useTreasuryQuery(
    api && treasuryAccount ? source : null,
    readFree,
  );
  const isLoading = !api || (!!treasuryAccount && !balance);

  return {
    free: isLoading ? 0 : balance?.value ?? null,
    treasuryAccount,
    isLoading,
  };
}
