import { useChainSettings } from "next-common/context/chain";
import { useEffect, useState } from "react";
import fetchBatchIdentities from "../../common/fetchBatchIdentities";
import useAddressIdentitySearch from "../../common/useAddressIdentitySearch";

const getAccounts = ({ account }) => [account];

export default function useSearchByAddressIdentity(
  searchValue = "",
  allItems = [],
) {
  const [identityMapping, setIdentityMapping] = useState({});
  const { identity: identityChain } = useChainSettings();

  useEffect(() => {
    const allAddresses = allItems?.map((item) => item.account);

    const fetchIdentities = async () => {
      const identities = await fetchBatchIdentities(
        identityChain,
        allAddresses,
      );
      setIdentityMapping(identities);
    };

    fetchIdentities();
  }, [allItems, identityChain]);

  return useAddressIdentitySearch(
    searchValue,
    allItems,
    getAccounts,
    identityMapping,
  );
}
