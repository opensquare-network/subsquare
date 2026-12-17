import { usePageProps } from "next-common/context/page";
import { getMainMenu } from "next-common/utils/consts/menu";
import { useUser } from "next-common/context/user";
import { useMemo } from "react";
import useIsAdmin from "./useIsAdmin";
import useHasActiveJudgementRequest from "next-common/components/people/hooks/useHasActiveJudgementRequest";

export default function useMainMenuData() {
  const user = useUser();
  const { summary, detail } = usePageProps();
  const hasActiveJudgementRequest = useHasActiveJudgementRequest();

  const isAdmin = useIsAdmin();

  return useMemo(() => {
    return getMainMenu({
      summary,
      currentTrackId: detail?.track,
      isAdmin,
      hasActiveJudgementRequest,
    }).filter((item) => {
      if (item.value === "account") {
        // not connect wallet
        return !!user?.address;
      }
      return true;
    });
  }, [
    detail?.track,
    summary,
    user?.address,
    isAdmin,
    hasActiveJudgementRequest,
  ]);
}
