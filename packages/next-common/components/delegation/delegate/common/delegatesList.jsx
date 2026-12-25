import React, { useState } from "react";
import LoadError from "./loadError";
import { TitleContainer } from "next-common/components/styled/containers/titleContainer";
import DelegationSortSelect from "./sortSelect";
import { useRouter } from "next/router";
import SearchResult from "./searchResult";
import { useDelegatesData } from "./useDelegatesData";
import DelegatesLoadable from "./loadable";
import DelegateEmpty from "./empty";
import DelegationSearchInput from "./searchInput";
import { SystemPlus } from "@osn/icons/subsquare";
import Pagination from "next-common/components/pagination";
import { getDelegatesQuery } from "./delegatesQuery";

export default function DelegatesList({ tab, Members, DelegateButton }) {
  const router = useRouter();

  const requestedPage = Number(router.query.page);
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;
  const sort = router.query.sort || "";
  const [searchAddress, setSearchAddress] = useState("");
  const { data, error, retry } = useDelegatesData({ tab, page, sort });
  const { items: delegates = [], total = 0, pageSize } = data || {};

  const setSort = (nextSort) => {
    if (sort === nextSort) return;
    router.push({ query: getDelegatesQuery(router.query, nextSort) }, null, {
      shallow: true,
    });
  };

  return (
    <>
      <TitleContainer>
        <span>
          List
          {!!total && (
            <span className="text-textTertiary text14Medium ml-1">{total}</span>
          )}
        </span>

        <DelegationSortSelect sort={sort} setSort={setSort} />
      </TitleContainer>

      <div className="px-6">
        <DelegationSearchInput
          address={searchAddress}
          setAddress={setSearchAddress}
          delegateButton={
            <DelegateButton
              defaultTargetAddress={searchAddress}
              size="large"
              iconLeft={<SystemPlus />}
            />
          }
        />
      </div>

      {searchAddress ? (
        <SearchResult
          searchAddress={searchAddress}
          Members={Members}
          DelegateButton={DelegateButton}
        />
      ) : error ? (
        <LoadError retry={retry}>Failed to load delegates.</LoadError>
      ) : (
        <DelegatesLoadable delegates={data}>
          {delegates.length === 0 ? (
            <DelegateEmpty />
          ) : (
            <Members page={page} delegates={delegates} />
          )}

          <div className="mt-2">
            <Pagination page={page} total={total} pageSize={pageSize} shallow />
          </div>
        </DelegatesLoadable>
      )}
    </>
  );
}
