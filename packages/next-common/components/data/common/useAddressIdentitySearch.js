import { isAddress } from "@polkadot/util-crypto";
import { useMemo, useState } from "react";
import { useDebounce } from "react-use";

export default function useAddressIdentitySearch(
  searchValue,
  rows,
  getAccounts,
  identityMapping,
) {
  const [debouncedSearchValue, setDebouncedSearchValue] = useState("");
  useDebounce(
    () => {
      setDebouncedSearchValue(searchValue);
    },
    500,
    [searchValue],
  );

  return useMemo(() => {
    const search = (debouncedSearchValue || "").toLowerCase();
    if (!search) {
      return rows;
    }

    const matches = isAddress(debouncedSearchValue)
      ? (account) => account.toLowerCase() === search
      : (account) => identityMapping[account]?.toLowerCase().includes(search);
    return rows?.filter((row) => getAccounts(row).some(matches));
  }, [debouncedSearchValue, rows, getAccounts, identityMapping]);
}
