import { MapDataList } from "next-common/components/dataList";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import useUpcomingAgendas from "./useUpcomingAgendas";
import { useColumnsDef } from "./columns";
import { ExecutionTimeProvider } from "./context";
import ScheduledTreasurySpendPrompt from "./scheduledTreasurySpendPrompt";

export default function SchedulerTable() {
  return (
    <ExecutionTimeProvider>
      <SchedulerTableContent />
    </ExecutionTimeProvider>
  );
}

function SchedulerTableContent() {
  const { height, agendas, loading, error } = useUpcomingAgendas();
  const columnsDef = useColumnsDef(height);

  return (
    <SecondaryCard>
      <div className="flex flex-col gap-4">
        <ScheduledTreasurySpendPrompt
          agendas={agendas}
          agendasLoading={loading}
        />
        <MapDataList
          data={agendas}
          columnsDef={columnsDef}
          noDataText={error ? "Failed to load scheduled calls" : "No data"}
          loading={loading}
        />
      </div>
    </SecondaryCard>
  );
}
