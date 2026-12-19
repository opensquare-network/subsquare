import useFellowshipReferendaActions from "../useFellowshipReferendaActions";
import VoteActionsLoadFailed from "next-common/components/pages/components/gov2/sidebar/tally/voteActions/loadFailed";
import { memo, useMemo, useEffect, useState, useCallback } from "react";
import { cn } from "next-common/utils";
import {
  useDesktopItemSize,
  useMobileItemSize,
} from "next-common/components/pages/components/gov2/sidebar/tally/voteActions/useListItemSize";
import useSearchVotes from "next-common/hooks/useSearchVotes";
import useColumns from "next-common/components/styledList/useColumns";
import VirtualList from "next-common/components/dataList/virtualList";
import { desktopColumns, mobileColumns } from "./columns";

function VoteActionsTable({ search = "" }) {
  const { loading, voteActions, failed, retry } =
    useFellowshipReferendaActions();
  const [sortedColumn, setSortedColumn] = useState("");

  const getVoter = useCallback((vote) => vote.who, []);
  const filteredVoteActions = useSearchVotes(search, voteActions, getVoter);

  const sortedVoteActions = useMemo(() => {
    if (sortedColumn === "Impact") {
      return [...filteredVoteActions].sort(
        (a, b) => b.data.vote.votes - a.data.vote.votes,
      );
    }
    return filteredVoteActions;
  }, [sortedColumn, filteredVoteActions]);

  if (failed) {
    return <VoteActionsLoadFailed onRetry={retry} />;
  }

  return (
    <>
      <>
        <div className="max-md:hidden">
          <DesktopTable
            setSortedColumn={setSortedColumn}
            voteActions={sortedVoteActions}
            listKey={`desktop-${search}-${sortedColumn}`}
            loading={loading}
          />
        </div>
        <div className="hidden max-md:block">
          <MobileTable
            voteActions={sortedVoteActions}
            loading={loading}
            listKey={`mobile-${search}-${sortedColumn}`}
          />
        </div>
      </>
      {/* <Table
        search={search}
        loading={loading}
        setSortedColumn={setSortedColumn}
        sortedVoteActions={sortedVoteActions}
        sortedColumn={sortedColumn}
      /> */}
    </>
  );
}

export function DesktopTable({
  voteActions,
  listKey,
  setSortedColumn,
  loading,
  listHeight = 600,
}) {
  const getItemSize = useDesktopItemSize(voteActions);
  const { sortedColumn, columns } = useColumns(desktopColumns, "", true);
  useEffect(() => {
    setSortedColumn(sortedColumn);
  }, [sortedColumn, setSortedColumn]);

  const row = useMemo(() => {
    return voteActions?.map((item) => {
      return desktopColumns.map((col) => col.render(item));
    });
  }, [voteActions]);

  return (
    <VirtualList
      key={listKey}
      columns={columns}
      rows={row}
      loading={loading}
      variableSize={true}
      getItemSize={getItemSize}
      listHeight={listHeight}
      overscanCount={3}
      noDataText="No data"
      className="scrollbar-hidden h-full"
    />
  );
}

export function MobileTable({
  voteActions,
  loading,
  listKey,
  listHeight = 600,
}) {
  const getItemSize = useMobileItemSize(voteActions);

  const columns = useMemo(() => {
    return [{ name: null }, { name: null }, { name: null }, { name: null }];
  }, []);

  const rows = useMemo(() => {
    return voteActions?.map((item) => {
      return [
        <div key={item.who} className="flex flex-col space-y-2 w-full">
          {mobileColumns.map((col, index) => (
            <div key={index}>{col.render(item)}</div>
          ))}
        </div>,
      ];
    });
  }, [voteActions]);

  return (
    <VirtualList
      className={cn(
        "[&_.datalist_.descriptions-item-label]:hidden",
        "[&_.datalist_.descriptions-item-value]:w-full",
        "scrollbar-hidden h-full",
      )}
      key={listKey}
      columns={columns}
      rows={rows}
      loading={loading}
      variableSize={true}
      getItemSize={getItemSize}
      listHeight={listHeight}
      overscanCount={3}
      noDataText="No data"
    />
  );
}

export default memo(VoteActionsTable);
