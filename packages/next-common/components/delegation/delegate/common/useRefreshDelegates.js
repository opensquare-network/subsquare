import { useModuleTab } from "next-common/components/profile/votingHistory/common";
import { useDelegatesRefresh } from "./refreshContext";

export default function useRefreshDelegates() {
  const tab = useModuleTab();
  return useDelegatesRefresh(tab).refresh;
}
