import {
  ReferendumActionPopup,
  ReferendumActionQuickStart,
} from "../common/referendumAction";

export default function KillReferendumPopup(props) {
  return <ReferendumActionPopup {...props} action="kill" />;
}

export function KillReferendumInnerPopupContent() {
  return <ReferendumActionQuickStart action="kill" />;
}
