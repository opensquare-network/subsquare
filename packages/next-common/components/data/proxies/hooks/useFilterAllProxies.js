import { useMemo } from "react";
import useMyRelatedSwitch from "../../common/useMyRelatedSwitch";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useSearchComponent from "../../common/useSearchComponent";
import useSearchByAddressIdentity from "./useSearchByAddressIdentity";
import { isSameAddress } from "next-common/utils";

export default function useFilterAllProxies(proxies = [], isLoading) {
  const { isOn: isMyRelated } = useMyRelatedSwitch();
  const address = useRealAddress();

  const { search = "" } = useSearchComponent();
  const searchedProxies = useSearchByAddressIdentity(search, proxies);

  const filteredProxies = useMemo(() => {
    if (isLoading || !searchedProxies) return [];
    if (!isMyRelated || !address) return searchedProxies;
    return searchedProxies.filter(
      ({ delegator, items }) =>
        isSameAddress(delegator, address) ||
        items.some(({ delegatee }) => isSameAddress(delegatee, address)),
    );
  }, [isLoading, searchedProxies, isMyRelated, address]);

  return {
    filteredProxies,
    total: filteredProxies.length,
    isLoading,
    filterKey: JSON.stringify([search, isMyRelated, isMyRelated && address]),
  };
}
