import { useMemo } from "react";
import useMyRelatedSwitch from "../../common/useMyRelatedSwitch";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useSearchComponent from "../../common/useSearchComponent";
import useSearchByAddressIdentity from "./useSearchByAddressIdentity";
import { isSameAddress } from "next-common/utils";

export default function useFilterAllVesting(vesting = [], isLoading) {
  const { isOn: isMyRelated } = useMyRelatedSwitch();
  const address = useRealAddress();

  const { search = "" } = useSearchComponent();
  const searchedVesting = useSearchByAddressIdentity(search, vesting);

  const filteredVesting = useMemo(() => {
    if (isLoading) {
      return [];
    }

    if (!isMyRelated || !address) {
      return searchedVesting;
    }

    return searchedVesting.filter(({ account }) =>
      isSameAddress(account, address),
    );
  }, [isLoading, searchedVesting, isMyRelated, address]);

  return {
    filteredVesting,
    total: filteredVesting.length,
    isLoading,
    filterKey: JSON.stringify([search, isMyRelated, isMyRelated && address]),
  };
}
