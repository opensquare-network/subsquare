import { useEffect, useState, useMemo } from "react";
import useMyRelatedSwitch from "../../common/useMyRelatedSwitch";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useSearchComponent from "../../common/useSearchComponent";
import useSearchByAddressIdentity from "./useSearchByAddressIdentity";
import { isSameAddress } from "next-common/utils";

export default function useFilterAllVesting(vesting = [], initialLoading) {
  const { isOn: isMyRelated } = useMyRelatedSwitch();
  const [isLoading, setIsLoading] = useState(true);
  const address = useRealAddress();

  const { search = "" } = useSearchComponent();
  const searchedVesting = useSearchByAddressIdentity(search, vesting);

  const filteredVesting = useMemo(() => {
    if (initialLoading) {
      return;
    }

    if (!isMyRelated || !address) {
      return searchedVesting;
    }

    return searchedVesting.filter(({ account }) =>
      isSameAddress(account, address),
    );
  }, [initialLoading, searchedVesting, isMyRelated, address]);

  useEffect(() => {
    if (initialLoading) {
      return;
    }

    setIsLoading(false);
  }, [initialLoading, filteredVesting]);

  return { filteredVesting, total: filteredVesting?.length, isLoading };
}
