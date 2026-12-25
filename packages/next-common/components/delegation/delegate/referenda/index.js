import { useState } from "react";
import Delegates from "next-common/components/delegation/delegate/referenda/members";
import { TitleContainer } from "next-common/components/styled/containers/titleContainer";
import DelegationSortSelect from "../common/sortSelect";
import { useRouter } from "next/router";
import ReferendaDelegationSearchResult from "./searchResult";
import { useReferendaDelegatesData } from "./useReferendaDelegatesData";
import DelegatesLoadable from "../common/loadable";
import DelegateEmpty from "../common/empty";
import DelegationSearchInput from "../common/searchInput";
import NewDelegateButton from "next-common/components/summary/allDelegation/newDelegateButton";
import { SystemPlus } from "@osn/icons/subsquare";
import Pagination from "next-common/components/pagination";
import { getReferendaDelegatesQuery } from "./referendaDelegatesQuery";

export default function ReferendaDelegates() {
  const router = useRouter();

  const page = Number(router.query.page) || 1;
  const sort = router.query.sort || "";
  const [searchAddress, setSearchAddress] = useState("");
  const {
    data: referendaDelegatesPageData,
    error,
    refresh,
  } = useReferendaDelegatesData({ page, sort });
  const {
    items: delegates = [],
    total = 0,
    pageSize,
  } = referendaDelegatesPageData || {};

  const setSort = (nextSort) => {
    if (sort === nextSort) return;
    router.push(
      { query: getReferendaDelegatesQuery(router.query, nextSort) },
      null,
      { shallow: true },
    );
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
            <NewDelegateButton
              defaultTargetAddress={searchAddress}
              size="large"
              iconLeft={<SystemPlus />}
            />
          }
        />
      </div>

      {searchAddress ? (
        <ReferendaDelegationSearchResult searchAddress={searchAddress} />
      ) : error ? (
        <div
          role="alert"
          className="text-center text14Medium text-textSecondary"
        >
          Failed to load delegates.
          <button
            type="button"
            className="ml-2 text-textLink"
            onClick={refresh}
          >
            Retry
          </button>
        </div>
      ) : (
        <DelegatesLoadable delegates={referendaDelegatesPageData}>
          {delegates.length === 0 ? (
            <DelegateEmpty />
          ) : (
            <Delegates page={page} delegates={delegates} />
          )}

          <div className="mt-2">
            <Pagination page={page} total={total} pageSize={pageSize} shallow />
          </div>
        </DelegatesLoadable>
      )}
    </>
  );
}
