import { useEffect, useState } from "react";
import { MapDataList } from "next-common/components/dataList";
import usePaginationComponent from "next-common/components/pagination/usePaginationComponent";
import { defaultPageSize } from "next-common/utils/constants";
import useStakingRewards from "./useStakingRewards";
import { useStakingRewardsEventIdColumn } from "./columns/eventId";
import { useStakingRewardsTimeAgeColumn } from "./columns/timeAge";
import { useStakingRewardsExtrinsicIdColumn } from "./columns/extrinsicId";
import { useStakingRewardsDestColumn } from "./columns/dest";
import { useStakingRewardsValidatorColumn } from "./columns/validator";
import { useStakingRewardsAmountColumn } from "./columns/amount";

function useColumnsDef() {
  const eventIdColumn = useStakingRewardsEventIdColumn();
  const timeAgeColumn = useStakingRewardsTimeAgeColumn();
  const extrinsicIdColumn = useStakingRewardsExtrinsicIdColumn();
  const destColumn = useStakingRewardsDestColumn();
  const validatorColumn = useStakingRewardsValidatorColumn();
  const amountColumn = useStakingRewardsAmountColumn();

  return [
    eventIdColumn,
    extrinsicIdColumn,
    timeAgeColumn,
    destColumn,
    validatorColumn,
    amountColumn,
  ];
}

export default function StakingRewardsList({ address, onTotalChange }) {
  const [totalCount, setTotalCount] = useState(null);
  const {
    page,
    setPage,
    component: pageComponent,
  } = usePaginationComponent(totalCount ?? 0, defaultPageSize);

  const { list, total, loading, error, retry } = useStakingRewards(
    address,
    page - 1,
  );

  if (totalCount !== total) {
    setTotalCount(total);
  }
  const lastPage = Math.max(1, Math.ceil(total / defaultPageSize));
  if (total !== null && page > lastPage) {
    setPage(lastPage);
  } else if (!page || page < 1 || (total === null && totalCount !== null)) {
    setPage(1);
  }

  useEffect(() => {
    onTotalChange?.(total);
  }, [total, onTotalChange]);

  const columnsDef = useColumnsDef();

  return (
    <div>
      <MapDataList
        columnsDef={columnsDef}
        data={list}
        loading={loading}
        noDataText={
          error ? (
            <span role="alert">
              <span>Failed to load staking rewards</span>
              <button
                type="button"
                className="ml-2 text-textLink"
                onClick={retry}
              >
                Retry
              </button>
            </span>
          ) : (
            "No staking rewards"
          )
        }
      />
      {pageComponent}
    </div>
  );
}
