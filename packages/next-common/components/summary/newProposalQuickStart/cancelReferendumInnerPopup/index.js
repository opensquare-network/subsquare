import {
  ReferendumActionPopup,
  ReferendumActionQuickStart,
} from "../common/referendumAction";

export default function CancelReferendumPopup(props) {
  return <ReferendumActionPopup {...props} action="cancel" />;
}

export function CancelReferendumInnerPopupContent() {
  return <ReferendumActionQuickStart action="cancel" />;
}
