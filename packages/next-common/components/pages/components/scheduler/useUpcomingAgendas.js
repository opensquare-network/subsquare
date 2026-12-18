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
  const { filteredData, loading, error } =
    useSchedulerAgendasWithScanHeight(height);
  return {
    height,
    agendas: height == null ? empty : filteredData,
    loading: loading || (!error && height == null),
    error,
  };
}
