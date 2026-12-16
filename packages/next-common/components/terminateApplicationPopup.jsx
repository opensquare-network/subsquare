import React, { useCallback, useState } from "react";
import nextApi from "next-common/services/nextApi";
import {
  newErrorToast,
  newSuccessToast,
} from "next-common/store/reducers/toastSlice";
import { useDispatch } from "react-redux";
import SecondaryButton from "next-common/lib/button/secondary";
import SubmitButton from "next-common/components/common/tx/submitButton";
import { usePost } from "next-common/context/post";
import { useEnsureLogin } from "next-common/hooks/useEnsureLogin";
import Popup from "./popup/wrapper/Popup";
import { useMountedState } from "react-use";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { getApplicationId } from "next-common/utils/fellowship/application/detailConfig";
import { useArticleActions } from "next-common/sima/context/articleActions";
import { terminateApplicationInfo } from "next-common/utils/consts/fellowship/application";

export default function TerminateApplicationPopup({ onClose, finalState }) {
  const postId = getApplicationId(usePost());
  const apiPath = usePostApiPath();
  const isMounted = useMountedState();
  const { reloadPost } = useArticleActions();
  const dispatch = useDispatch();
  const [isLoading, setIsLoading] = useState();
  const { ensureLogin } = useEnsureLogin();

  const terminateInfo = terminateApplicationInfo[finalState];

  const doSubmit = useCallback(async () => {
    setIsLoading(true);
    try {
      if (!(await ensureLogin()) || !isMounted()) return;
      const { error } = await nextApi.post(`${apiPath}/${postId}/terminate`, {
        finalState,
      });
      if (error) {
        if (isMounted()) dispatch(newErrorToast(error.message));
        return;
      }
      if (isMounted()) {
        dispatch(newSuccessToast("Application terminated"));
        onClose();
      }
      // The popup may have closed while the request was in flight. This
      // reload is bound to the original post provider, not the current URL.
      await reloadPost();
    } catch (e) {
      if (isMounted()) dispatch(newErrorToast(e.message));
    } finally {
      if (isMounted()) setIsLoading(false);
    }
  }, [
    dispatch,
    ensureLogin,
    finalState,
    onClose,
    apiPath,
    postId,
    isMounted,
    reloadPost,
  ]);

  if (!terminateInfo || postId == null) {
    return null;
  }

  return (
    <Popup title={terminateInfo.title} onClose={onClose}>
      <div>
        <span className="text14Medium text-textPrimary">
          {terminateInfo.confirmText}
        </span>
      </div>
      <div className="flex gap-[8px] justify-end">
        <SecondaryButton disabled={isLoading} onClick={onClose}>
          Cancel
        </SecondaryButton>
        <SubmitButton
          loading={isLoading}
          className="!bg-red500"
          onClick={doSubmit}
        >
          Confirm
        </SubmitButton>
      </div>
    </Popup>
  );
}
