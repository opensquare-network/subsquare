import styled from "styled-components";
import CurveIconOrigin from "../../../icons/curve";
import {
  useApprovalPercentage,
  useSupportPercentage,
} from "../../../../context/post/gov2/percentage";
import dynamicPopup from "next-common/lib/dynamic/popup";
import { useSharedPopupOpenState } from "next-common/context/popup/switch";
import { useReferendumTally } from "next-common/hooks/referenda/useReferendumInfo";
import useSupportPerbill from "next-common/utils/gov2/tally/useSupportPerbill";
import { SystemExpand } from "@osn/icons/subsquare";

const ThresholdCurvesGov2TallyPopup = dynamicPopup(() =>
  import("next-common/components/charts/thresholdCurve/gov2TallyPopup"),
);

const CurveIcon = styled(CurveIconOrigin)`
  cursor: pointer;

  &:hover {
    path {
      stroke: var(--textSecondary);
    }
  }
`;

export const ExpandIcon = styled(SystemExpand)`
  cursor: pointer;
  width: 16px;
  height: 16px;
  color: var(--textSecondary);

  &:hover {
    color: var(--textPrimary);
  }
`;

export function CurvePopupOpener() {
  const [, setVisible] = useSharedPopupOpenState();
  return (
    <button onClick={() => setVisible(true)}>
      <CurveIcon />
    </button>
  );
}

export function CurvePopupExpander() {
  const [, setVisible] = useSharedPopupOpenState();
  return (
    <button onClick={() => setVisible(true)}>
      <ExpandIcon />
    </button>
  );
}

export default function CurvePopup() {
  const [visible, setVisible] = useSharedPopupOpenState();
  const tally = useReferendumTally();
  const supportPerbill = useSupportPerbill(tally);
  const approvalPercentage = useApprovalPercentage(tally);
  const supportPercentage = useSupportPercentage(supportPerbill);

  const closeFunc = () => {
    setVisible(false);
  };

  return (
    <>
      {visible && (
        <ThresholdCurvesGov2TallyPopup
          closeFunc={closeFunc}
          supportPerbill={supportPerbill}
          supportPercentage={supportPercentage}
          approvalPercentage={approvalPercentage}
        />
      )}
    </>
  );
}
