import { useState, useMemo } from "react";
import { MapDataList } from "next-common/components/dataList";
import useClampedPagination from "next-common/components/pagination/useClampedPagination";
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
  const { page, component: pageComponent } = useClampedPagination(list);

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
