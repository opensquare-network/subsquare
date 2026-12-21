import { isAddress } from "@polkadot/util-crypto";
import { useChainSettings } from "next-common/context/chain";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { useMemo, useState } from "react";
import { useDebounce } from "react-use";
import fetchBatchIdentities from "./fetchBatchIdentities";

function useIdentityMapping(rows, getAccounts, enabled) {
  const { identity: identityChain } = useChainSettings();
  // Sorting or replacing rows can change the results without changing the lookup.
  const accountKey = useMemo(() => {
    if (!enabled || !rows?.length) {
      return null;
    }

    const accounts = new Set(rows.flatMap(getAccounts).filter(Boolean));
    return accounts.size ? JSON.stringify([...accounts].sort()) : null;
  }, [enabled, rows, getAccounts]);

  const load = useMemo(() => {
    if (!identityChain || !accountKey) {
      return null;
    }

    return () => fetchBatchIdentities(identityChain, JSON.parse(accountKey));
  }, [identityChain, accountKey]);

  return useAsyncQuery(load)?.value;
}

export default function useAddressIdentitySearch(
  searchValue,
  rows,
  getAccounts,
) {
  const [query, setQuery] = useState("");
  useDebounce(
    () => {
      setQuery(searchValue?.trim() ? searchValue : "");
    },
    500,
    [searchValue],
  );

  const search = query.toLowerCase();
  const byAddress = useMemo(() => !!query && isAddress(query), [query]);
  const identityMapping = useIdentityMapping(
    rows,
    getAccounts,
    !!search && !byAddress,
  );

  return useMemo(() => {
    if (!search) {
      return rows;
    }

    if (!byAddress && !identityMapping) {
      return [];
    }

    const matches = byAddress
      ? (account) => account.toLowerCase() === search
      : (account) => identityMapping[account]?.toLowerCase().includes(search);
    return rows?.filter((row) => getAccounts(row).some(matches));
  }, [search, byAddress, rows, getAccounts, identityMapping]);
}
