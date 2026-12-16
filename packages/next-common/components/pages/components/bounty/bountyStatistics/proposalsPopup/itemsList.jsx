import React, { useEffect, useMemo, useState } from "react";
import { MapDataList } from "next-common/components/dataList";
import Pagination from "next-common/components/pagination";
import { usePageProps } from "next-common/context/page";
import { usePost, usePostResource } from "next-common/context/post";
import SecondaryButton from "next-common/lib/button/secondary";
import { fetchBountyPayouts } from "next-common/services/detail/bountyPayouts";
import { getBountyPayoutPage } from "next-common/utils/treasury/bounty/statistics";
import { childBountyColumnsDef } from "./columns";

const pageSize = 10;

function PayoutPage({ payouts, childPath, bountyIndex }) {
  const [items, setItems] = useState();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setItems(undefined);
    fetchBountyPayouts(childPath, bountyIndex, payouts, signal)
      .catch(() => null)
      .then((rows) => {
        if (!signal.aborted) setItems(rows);
      });
    return () => controller.abort();
  }, [childPath, bountyIndex, payouts, attempt]);

  if (items === null) {
    return (
      <div className="flex items-center justify-between gap-2" role="alert">
        Couldn’t load child bounties.
        <SecondaryButton onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </SecondaryButton>
      </div>
    );
  }
  return (
    <MapDataList
      noDataText="No child bounties"
      loading={items === undefined}
      data={items ?? []}
      columnsDef={childBountyColumnsDef}
    />
  );
}

export default function ItemsList({ payoutIds }) {
  const { statistics } = usePageProps();
  const { bountyIndex } = usePost();
  const { childPath } = usePostResource().capabilities.bounty;
  const [page, setPage] = useState(1);
  const rows = useMemo(
    () => getBountyPayoutPage(statistics, payoutIds, page, pageSize),
    [statistics, payoutIds, page],
  );
  return (
    <>
      <PayoutPage
        key={`${childPath}/${bountyIndex}/${page}`}
        payouts={rows}
        childPath={childPath}
        bountyIndex={bountyIndex}
      />
      {payoutIds.length > pageSize && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={payoutIds.length}
          buttonMode
          onPageChange={(_, next) => setPage(next)}
        />
      )}
    </>
  );
}
