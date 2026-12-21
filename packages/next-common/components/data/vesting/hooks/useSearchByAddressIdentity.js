import useAddressIdentitySearch from "../../common/useAddressIdentitySearch";

const getAccounts = ({ account }) => [account];

export default function useSearchByAddressIdentity(
  searchValue = "",
  allItems = [],
) {
  return useAddressIdentitySearch(searchValue, allItems, getAccounts);
}
