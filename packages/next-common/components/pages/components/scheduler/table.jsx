import { useEffect, useReducer, useState } from "react";
import { MapDataList } from "next-common/components/dataList";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import useUpcomingAgendas from "./useUpcomingAgendas";
import { useColumnsDef } from "./columns";
import { ExecutionTimeProvider } from "./context";
import { SchedulerCallsProvider } from "next-common/hooks/useSchedulerCalls";
import ScheduledTreasurySpendPrompt from "./scheduledTreasurySpendPrompt";

export default function SchedulerTable() {
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  return (
    <ExecutionTimeProvider>
      <SchedulerCallsProvider key={attempt}>
        <SchedulerTableContent retry={retry} />
      </SchedulerCallsProvider>
    </ExecutionTimeProvider>
  );
}

function Status({ message, onRetry }) {
  return (
    <span role="status" className="text14Medium text-textTertiary">
      {message}
      {onRetry && (
        <button type="button" className="ml-2 text-textLink" onClick={onRetry}>
          Retry
        </button>
      )}
    </span>
  );
}

function SlowRequest({ stage, onRetry }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    // Keep the original request alive until the user chooses to replace it.
    const timer = setTimeout(() => setSlow(true), 15000);
    return () => clearTimeout(timer);
  }, []);
  if (!slow) return null;
  if (stage === "height") return <Status message="Waiting for block height…" />;
  return (
    <Status
      message={
        stage === "connection"
          ? "Still connecting to the node…"
          : "Still loading scheduled calls…"
      }
      onRetry={onRetry}
    />
  );
}

function SchedulerTableContent({ retry }) {
  const { height, agendas, loading, error, stage, retryConnection } =
    useUpcomingAgendas();
  const columnsDef = useColumnsDef(height);
  function onRetry() {
    // Remount only the table query. A ready client and the time toggle survive.
    retryConnection?.();
    retry();
  }
  const connecting = stage === "connection";
  const retryAction = connecting && !retryConnection ? null : onRetry;
  const failure = connecting
    ? "Failed to connect to the node."
    : "Failed to load scheduled calls.";

  return (
    <SecondaryCard>
      <div className="flex flex-col gap-4">
        <ScheduledTreasurySpendPrompt
          agendas={agendas}
          agendasLoading={loading}
        />
        {loading && <SlowRequest stage={stage} onRetry={retryAction} />}
        <MapDataList
          data={agendas}
          columnsDef={columnsDef}
          noDataText={
            error ? (
              <Status message={failure} onRetry={retryAction} />
            ) : (
              "No data"
            )
          }
          loading={loading}
        />
      </div>
    </SecondaryCard>
  );
}
