import { usePageProperties } from "next-common/context/page";
import useAhmLatestHeight from "next-common/hooks/ahm/useAhmLatestheight";
import { useSchedulerAgendasWithScanHeight } from "next-common/hooks/useSchedulerAgendas";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";

const empty = [];

export default function useUpcomingAgendas() {
  const { scanHeight, relayScanHeight } = usePageProperties();
  // Asset Hub stores the agenda, but its Scheduler uses relay block numbers.
  const liveHeight = useAhmLatestHeight();
  const initialHeight = isAssetHubMigrated() ? relayScanHeight : scanHeight;
  // The scan API reports zero when the height isn't available yet.
  const height = liveHeight || initialHeight || null;
  const { data, filteredData, loading, error, awaitingApi, retryConnection } =
    useSchedulerAgendasWithScanHeight(height);
  // An empty response needs no height to establish that no tasks are due.
  const waitingForHeight =
    !loading && !error && data.length > 0 && height == null;
  return {
    height,
    agendas: height == null ? empty : filteredData,
    loading: loading || waitingForHeight,
    error,
    stage: awaitingApi ? "connection" : waitingForHeight ? "height" : "agenda",
    retryConnection,
  };
}
