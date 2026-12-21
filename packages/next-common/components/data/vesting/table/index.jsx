import { useState, useMemo } from "react";
import { MapDataList } from "next-common/components/dataList";
import usePaginationComponent from "next-common/components/pagination/usePaginationComponent";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import ScrollerX from "next-common/components/styled/containers/scrollerX";
import TableHeader from "next-common/components/data/common/tableHeader";
import {
  VestingProvider,
  useVestingContext,
} from "next-common/context/vesting";
import { defaultPageSize } from "next-common/utils/constants";
import { getColumns } from "./columns";
import VestingDetailPopup from "../popup/detailPopup";
import useFilterAllVesting from "../hooks/useFilterAllVesting";
import { VestPopupProvider, useVestPopup } from "../context/vestPopupContext";
import dynamicPopup from "next-common/lib/dynamic/popup";
import NewVest from "next-common/components/data/vesting/newVest";

const VestPopup = dynamicPopup(() => import("../popup/vestPopup"));

function useVestingPagination({ total, isLoading, filterKey }) {
  const pagination = usePaginationComponent(total, defaultPageSize);
  const { page, setPage } = pagination;
  const [previousFilter, setPreviousFilter] = useState(filterKey);
  const lastPage = Math.max(1, Math.ceil(total / defaultPageSize));
  const validPage = Math.min(lastPage, Math.max(1, page || 1));

  // Correct the shared pager before React renders its children or the rows.
  if (previousFilter !== filterKey) {
    setPreviousFilter(filterKey);
    setPage(1);
  } else if (!isLoading && page !== validPage) {
    setPage(validPage);
  }

  return pagination;
}

function VestingExplorerTableContent() {
  const {
    data,
    isLoading: loading,
    sortField,
    sortDirection,
    onSort,
  } = useVestingContext();
  const [selectedAccount, setSelectedAccount] = useState(null);
  const list = useFilterAllVesting(data, loading);
  const { filteredVesting, total, isLoading } = list;
  const { page, component: pageComponent } = useVestingPagination(list);

  const dataListWithActions = useMemo(() => {
    const start = (page - 1) * defaultPageSize;
    const rows = filteredVesting.slice(start, start + defaultPageSize);
    return rows.map((item) => ({
      ...item,
      onCheckDetail: () => setSelectedAccount(item.account),
    }));
  }, [filteredVesting, page]);

  const selectedData = useMemo(() => {
    if (!selectedAccount) return null;
    return data.find((item) => item.account === selectedAccount);
  }, [selectedAccount, data]);

  const columns = useMemo(() => {
    return getColumns({ sortField, sortDirection, onSort });
  }, [sortField, sortDirection, onSort]);

  return (
    <>
      <div className="flex flex-col gap-y-4">
        <TableHeader total={total} loading={isLoading} extra={<NewVest />} />
        <SecondaryCard className="space-y-2">
          <ScrollerX>
            <MapDataList
              columnsDef={columns}
              data={dataListWithActions}
              loading={isLoading}
              noDataText="No vesting data"
            />
          </ScrollerX>
          {total > 0 && pageComponent}
        </SecondaryCard>
      </div>

      {!isLoading && selectedAccount && (
        <VestingDetailPopup
          account={selectedAccount}
          data={selectedData}
          onClose={() => setSelectedAccount(null)}
        />
      )}
    </>
  );
}

function VestPopupInContext() {
  const { visible, hideVestPopup } = useVestPopup();
  if (!visible) {
    return null;
  }

  return <VestPopup onClose={hideVestPopup} />;
}

export default function VestingExplorerTable() {
  return (
    <VestingProvider>
      <VestPopupProvider>
        <VestingExplorerTableContent />
        <VestPopupInContext />
      </VestPopupProvider>
    </VestingProvider>
  );
}
