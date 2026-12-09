import { useChain } from "next-common/context/chain";
import { useListPagination } from "next-common/components/pagination/usePaginationComponent";
import { backendApi } from "next-common/services/nextApi";
import { encodeAddressToChain } from "next-common/services/address";
import { fetchIdentities } from "next-common/services/identity";
import { defaultPageSize, EmptyList } from "next-common/utils/constants";
import { isPolkadotChain } from "next-common/utils/chain";
import getChainSettings from "next-common/utils/consts/settings";
import { getIdentityDisplay } from "next-common/utils/identity";
import { useMemo, useState } from "react";
import { useAsync } from "react-use";
import BeneficiariesFilters from "./filters";
import { filterBeneficiaries, getBeneficiaryTagOptions } from "./model";

export default function useBeneficiaries() {
  const chain = useChain();
  const [tag, setTag] = useState("");
  const [search, setSearch] = useState("");
  const showTagFilter = isPolkadotChain(chain);

  const { value: beneficiaries = EmptyList, loading } = useAsync(async () => {
    const { result = EmptyList } = await backendApi.fetch(
      "/treasury/beneficiaries",
      { all: true },
    );
    if (result.items.length !== result.total) {
      throw new Error("Failed to load all treasury beneficiaries");
    }
    const identityChain = getChainSettings(chain).identity;
    const addressPairs = result.items.map(({ address }) => ({
      address,
      identityAddress: encodeAddressToChain(address, identityChain),
    }));
    const identities = await fetchIdentities(
      identityChain,
      addressPairs.map(({ identityAddress }) => identityAddress),
    );

    return {
      ...result,
      items: result.items.map((beneficiary, index) => ({
        ...beneficiary,
        identity: getIdentityDisplay(
          identities.get(addressPairs[index].identityAddress),
        ),
      })),
    };
  }, [chain]);

  const tagOptions = useMemo(
    () => getBeneficiaryTagOptions(beneficiaries.items),
    [beneficiaries.items],
  );
  const filteredBeneficiaries = useMemo(
    () => filterBeneficiaries(beneficiaries.items, { tag, search }),
    [beneficiaries.items, tag, search],
  );
  const { pagedItems, component: pagination } = useListPagination(
    filteredBeneficiaries,
    defaultPageSize,
    { buttonMode: true },
  );

  const filters = (
    <BeneficiariesFilters
      showTagFilter={showTagFilter}
      tag={tag}
      tagOptions={tagOptions}
      onTagChange={setTag}
      search={search}
      onSearchChange={setSearch}
      disabled={loading}
    />
  );

  return {
    beneficiaries: pagedItems,
    total: filteredBeneficiaries.length,
    loading,
    filters,
    pagination,
    showTagColumn: showTagFilter,
  };
}
