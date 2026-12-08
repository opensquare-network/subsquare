import { CATEGORIZED_TAB_ID, TABLE_TAB_ID } from "./viewTypeTabs";
import useTreasuryProjectsView from "./hooks/useTreasuryProjectsView";
import StatisticsView from "./statisticsView";
import TableView from "./tableView";

export default function TreasuryProjectsContent() {
  const { selectedTabId, headerBar } = useTreasuryProjectsView();

  return (
    <div className="flex flex-col gap-y-6">
      {headerBar}
      {selectedTabId === CATEGORIZED_TAB_ID && <StatisticsView />}
      {selectedTabId === TABLE_TAB_ID && <TableView />}
    </div>
  );
}
