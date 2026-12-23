import { useMemo } from "react";
import { useChain } from "next-common/context/chain";
import { useTreasuryPapiPallet } from "next-common/context/treasury";
import {
  deriveTreasuryAccount,
  fixedTreasuryAccounts,
} from "next-common/utils/treasury/account";
import useTreasuryQuery from "./useTreasuryQuery";

async function readAccount({ papi, chain, pallet }) {
  const palletId = await papi.constants?.[pallet]?.PalletId?.();
  return deriveTreasuryAccount(chain, palletId);
}

function useTreasuryAccountState(papi) {
  const chain = useChain();
  const pallet = useTreasuryPapiPallet();
  const source = useMemo(
    () => ({ papi, chain, pallet }),
    [papi, chain, pallet],
  );
  const fixed = fixedTreasuryAccounts[chain];
  const account = useTreasuryQuery(papi && !fixed ? source : null, readAccount);

  return {
    source,
    treasuryAccount: fixed ?? account?.value,
    isLoading: !fixed && !account,
  };
}

export function useTreasuryAccountWithPapi(papi) {
  return useTreasuryAccountState(papi).treasuryAccount;
}

async function readFree({ papi, treasuryAccount }) {
  const account = await papi.query.System.Account.getValue(treasuryAccount);
  return account?.data?.free?.toString() ?? "0";
}

export default function useTreasuryFreeWithPapi(papi) {
  const {
    source,
    treasuryAccount,
    isLoading: isAccountLoading,
  } = useTreasuryAccountState(papi);
  const balanceSource = useMemo(
    () =>
      source.papi && treasuryAccount ? { ...source, treasuryAccount } : null,
    [source, treasuryAccount],
  );
  const balance = useTreasuryQuery(balanceSource, readFree);
  const isLoading =
    !papi || isAccountLoading || (!!treasuryAccount && !balance);

  return {
    // Keep a failed read distinct from a confirmed zero balance.
    free: isLoading ? 0 : balance?.value ?? null,
    treasuryAccount,
    isLoading,
  };
}
