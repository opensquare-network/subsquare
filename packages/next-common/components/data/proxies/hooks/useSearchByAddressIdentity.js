import { useChainSettings } from "next-common/context/chain";
import { useEffect, useState } from "react";
import fetchBatchIdentities from "../../common/fetchBatchIdentities";
import useAddressIdentitySearch from "../../common/useAddressIdentitySearch";

const getAccounts = ({ delegator, items }) => [
  delegator,
  ...items.map(({ delegatee }) => delegatee),
];

export default function useSearchByAddressIdentity(
  searchValue = "",
  allProxies = [],
) {
  const [identityMapping, setIdentityMapping] = useState({});
  const { identity: identityChain } = useChainSettings();

  useEffect(() => {
    const allAccounts = new Set();

    allProxies?.forEach(({ delegator, items }) => {
      allAccounts.add(delegator);
      items.forEach(({ delegatee }) => allAccounts.add(delegatee));
    });

    const accountList = Array.from(allAccounts);

    const fetchIdentities = async () => {
      const identities = await fetchBatchIdentities(identityChain, accountList);
      setIdentityMapping(identities);
    };

    fetchIdentities();
  }, [allProxies, identityChain]);

  return useAddressIdentitySearch(
    searchValue,
    allProxies,
    getAccounts,
    identityMapping,
  );
}
