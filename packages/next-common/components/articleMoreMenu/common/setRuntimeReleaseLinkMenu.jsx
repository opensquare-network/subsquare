import { noop } from "lodash-es";
import { useState } from "react";
import { SystemLink } from "@osn/icons/subsquare";
import { OptionItem } from "next-common/components/internalDropdown/styled";
import { usePost } from "next-common/context/post";
import dynamicPopup from "next-common/lib/dynamic/popup";

const RuntimeReleaseLinkPopup = dynamicPopup(() =>
  import("next-common/components/runtimeReleaseLinkPopup"),
);

export default function SetRuntimeReleaseLinkMenu({ setShow = noop }) {
  const [showPopup, setShowPopup] = useState(false);
  const post = usePost();

  return (
    <div>
      <OptionItem
        onClick={() => {
          setShow(false);
          setShowPopup(true);
        }}
      >
        <div className="mr-2">
          <SystemLink />
        </div>
        <span>
          {post?.runtimeReleaseLink
            ? "Update Runtime Release Link"
            : "Set Runtime Release Link"}
        </span>
      </OptionItem>
      {showPopup && <RuntimeReleaseLinkPopup setShow={setShowPopup} />}
    </div>
  );
}
