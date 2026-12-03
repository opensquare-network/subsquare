import { noop } from "lodash-es";
import { useState } from "react";
import { useDispatch } from "react-redux";
import Popup from "next-common/components/popup/wrapper/Popup";
import { PopupButtonWrapper } from "next-common/components/popup/wrapper";
import Input from "next-common/lib/input";
import PrimaryButton from "next-common/lib/button/primary";
import SecondaryButton from "next-common/lib/button/secondary";
import nextApi from "next-common/services/nextApi";
import { usePost } from "next-common/context/post";
import { useArticleActions } from "next-common/sima/context/articleActions";
import { useEnsureLogin } from "next-common/hooks/useEnsureLogin";
import {
  newErrorToast,
  newSuccessToast,
} from "next-common/store/reducers/toastSlice";

const GITHUB_HOSTNAMES = ["github.com", "www.github.com"];

function isValidGithubLink(value) {
  if (!value) {
    return true;
  }

  try {
    const url = new URL(value);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      GITHUB_HOSTNAMES.includes(url.hostname)
    );
  } catch {
    return false;
  }
}

export default function RuntimeReleaseLinkPopup({ setShow = noop }) {
  const post = usePost();
  const { reloadPost } = useArticleActions();
  const { ensureLogin } = useEnsureLogin();
  const dispatch = useDispatch();
  const [link, setLink] = useState(post?.runtimeReleaseLink || "");
  const [loading, setLoading] = useState(false);

  const trimmedLink = link.trim();
  const isValid = isValidGithubLink(trimmedLink);

  async function save() {
    if (loading || !isValid) {
      return;
    }

    setLoading(true);
    try {
      // The admin may only have connected a wallet without logging in yet,
      // in which case the request would fail with a 401.
      if (!(await ensureLogin())) {
        return;
      }

      const { error } = await nextApi.patch(
        `gov2/referendums/${post._id}/runtime-release-link`,
        { runtimeReleaseLink: trimmedLink || null },
      );
      if (error) {
        dispatch(newErrorToast(error.message));
        return;
      }

      await reloadPost();
      dispatch(
        newSuccessToast(
          trimmedLink
            ? "Runtime release link saved"
            : "Runtime release link removed",
        ),
      );
      setShow(false);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Popup title="Runtime Release Link" onClose={() => setShow(false)}>
      <div>
        <div className="text14Bold text-textPrimary mb-2">
          GitHub release link
        </div>
        <Input
          value={link}
          onValueChange={setLink}
          placeholder="https://github.com/paritytech/polkadot-sdk/releases/tag/..."
          error={!isValid && "Please enter a valid GitHub link"}
        />
        <p className="mt-2 text12Normal text-textTertiary">
          Leave it empty to remove the link.
        </p>
      </div>
      <PopupButtonWrapper className="gap-[8px]">
        <SecondaryButton onClick={() => setShow(false)}>Cancel</SecondaryButton>
        <PrimaryButton disabled={!isValid} loading={loading} onClick={save}>
          Save
        </PrimaryButton>
      </PopupButtonWrapper>
    </Popup>
  );
}
