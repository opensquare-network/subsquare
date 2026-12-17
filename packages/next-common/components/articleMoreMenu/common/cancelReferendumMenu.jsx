import dynamicPopup from "next-common/lib/dynamic/popup";
import { noop } from "lodash-es";
import { usePost } from "next-common/context/post";
import { useState } from "react";
import { CancelReferendumMenuItem } from "./menuItems";

const CancelReferendumPopup = dynamicPopup(() =>
  import("next-common/components/summary/newProposalQuickStart/cancelReferendumInnerPopup"),
);

export default function CancelReferendumMenu({ setShow = noop }) {
  const post = usePost();

  const [showCancelReferendumPopup, setShowCancelReferendumPopup] =
    useState(false);
  return (
    <div>
      <CancelReferendumMenuItem
        onClick={() => {
          setShowCancelReferendumPopup(true);
          setShow(false);
        }}
      />
      {showCancelReferendumPopup && (
        <CancelReferendumPopup
          referendumIndex={post?.referendumIndex}
          onClose={() => setShowCancelReferendumPopup(false)}
        />
      )}
    </div>
  );
}
