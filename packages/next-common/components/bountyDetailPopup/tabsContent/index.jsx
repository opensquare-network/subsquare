import Tabs from "next-common/components/tabs";
import React, { useState } from "react";
import { useAsyncRetry } from "react-use";
import { backendApi } from "next-common/services/nextApi";
import ChildBountyList from "./childBountyList";

const pageSize = 25;

function BountyDetailPopupTabs({ total, bountyIndex }) {
  const [page, setPage] = useState(1);
  const { value, loading, error, retry } = useAsyncRetry(async () => {
    const { result, error } = await backendApi.fetch(
      `treasury/bounties/${bountyIndex}/child-bounties`,
      { page, pageSize },
    );
    if (!result)
      throw new Error(error?.message || "Could not load child bounties");
    return result;
  }, [bountyIndex, page]);
  const count = value?.total ?? total;
  const tabs = [
    {
      value: "childBounties",
      label: "Child Bounties",
      labelExtra: (
        <span className="text14Medium text-textTertiary ml-1 flex">
          {count}
        </span>
      ),
      content:
        error && !loading ? (
          <button type="button" className="mt-2 text-textLink" onClick={retry}>
            Failed to load child bounties. Retry
          </button>
        ) : (
          <ChildBountyList
            items={value?.items}
            loading={loading}
            pagination={{
              page: loading ? page : value?.page ?? page,
              pageSize,
              total: count,
              onPageChange: (_, target) => setPage(target),
            }}
            className="mt-2"
          />
        ),
    },
  ];

  const [activeTabValue, setActiveTabValue] = useState(tabs[0].value);

  return (
    <Tabs
      tabs={tabs}
      activeTabValue={activeTabValue}
      onTabClick={(tab) => {
        setActiveTabValue(tab.value);
      }}
    />
  );
}

export default React.memo(BountyDetailPopupTabs);
