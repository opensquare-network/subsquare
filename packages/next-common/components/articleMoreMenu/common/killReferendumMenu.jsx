import dynamicPopup from "next-common/lib/dynamic/popup";
import { noop } from "lodash-es";
import { usePost } from "next-common/context/post";
import { useState } from "react";
import { KillReferendumMenuItem } from "./menuItems";

const KillReferendumPopup = dynamicPopup(() =>
  import("next-common/components/summary/newProposalQuickStart/killReferendumInnerPopup"),
);

export default function KillReferendumMenu({ setShow = noop }) {
  const post = usePost();
  const [showKillReferendumPopup, setShowKillReferendumPopup] = useState(false);

  return (
    <div>
      <KillReferendumMenuItem
        onClick={() => {
          setShowKillReferendumPopup(true);
          setShow(false);
        }}
      />
      {showKillReferendumPopup && (
        <KillReferendumPopup
          referendumIndex={post?.referendumIndex}
          onClose={() => setShowKillReferendumPopup(false)}
        />
      )}
    </div>
  );
}
