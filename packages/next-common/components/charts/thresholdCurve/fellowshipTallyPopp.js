import { Fragment } from "react";
import { useChain } from "next-common/context/chain";
import { isCollectivesChain } from "next-common/utils/chain";
import {
  useReferendaPallet,
  referendaPallets,
} from "next-common/context/referenda/pallet";
import { CollectivesFellowshipCurveChartWithContextWrapper } from "./fellowshipCurveChart/collectivesFellowshipCurveChartWithContext";
import Popup from "../../popup/wrapper/Popup";
import { noop } from "lodash-es";
import "../globalConfig";
import ThresholdCurvesGov2TallyLegend from "./legend/gov2TallyLegend";
import {
  useApprovalThreshold,
  useSupportThreshold,
} from "next-common/context/post/gov2/threshold";
import ThresholdSupportCard from "./thresholdCards/support";
import ThresholdApprovalCard from "./thresholdCards/approval";
import FellowshipCurveChart from "./fellowshipCurveChart";
import Flex from "next-common/components/styled/flex";
import HowOpenGovWorks from "next-common/components/howOpenGovWorks";
import { FellowshipReferendaActionsProvider } from "./context/fellowshipReferendaActionsContext";
import ConfirmationEstimation from "./gov2TallyPopup/confirmationEstimation";
import FellowshipActions from "./fellowshipActions";

export default function ThresholdCurvesFellowshipTallyPopup({
  closeFunc = noop,
  supportPerbill = 0,
  supportPercentage = 0,
  approvalPercentage = 0,
}) {
  const chain = useChain();
  const pallet = useReferendaPallet();
  // Ambassador shares the threshold popup but has no history or actions API.
  const showHistory =
    isCollectivesChain(chain) && pallet === referendaPallets.fellowship;
  const ActionsProvider = showHistory
    ? FellowshipReferendaActionsProvider
    : Fragment;
  const Chart = showHistory
    ? CollectivesFellowshipCurveChartWithContextWrapper
    : FellowshipCurveChart;
  const approvalThreshold = useApprovalThreshold();
  const supportThreshold = useSupportThreshold();

  return (
    <Popup title="Threshold Curves" className="w-[960px]" onClose={closeFunc}>
      <ActionsProvider>
        <Chart />
        <ThresholdCurvesGov2TallyLegend showAyeNay={false} />

        <Flex className="flex max-sm:flex-col grow gap-[16px]">
          <ThresholdApprovalCard
            approvalThreshold={approvalThreshold}
            approvalPercentage={approvalPercentage}
          />

          <ThresholdSupportCard
            supportThreshold={supportThreshold}
            supportPerbill={supportPerbill}
            supportPercentage={supportPercentage}
          />
        </Flex>

        <ConfirmationEstimation
          approvePercentage={approvalPercentage}
          supportPercentage={supportPercentage}
        />

        {showHistory && <FellowshipActions />}

        <div className="mt-[16px]">
          <HowOpenGovWorks anchor="referenda" />
        </div>
      </ActionsProvider>
    </Popup>
  );
}
