import useAddressIdentitySearch from "../../common/useAddressIdentitySearch";

const getAccounts = ({ delegator, items }) => [
  delegator,
  ...items.map(({ delegatee }) => delegatee),
];

export default function useSearchByAddressIdentity(
  searchValue = "",
  allProxies = [],
) {
  return useAddressIdentitySearch(searchValue, allProxies, getAccounts);
}
