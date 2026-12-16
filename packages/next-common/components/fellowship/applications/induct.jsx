import React, { useCallback, useState } from "react";
import { useMountedState } from "react-use";
import PrimaryButton from "next-common/lib/button/primary";
import SubmitButton from "next-common/components/common/tx/submitButton";
import { useCoreFellowshipPallet } from "next-common/context/collectives/collectives";
import Tooltip from "next-common/components/tooltip";
import { useFellowshipCanInductMember } from "next-common/hooks/fellowship/useFellowshipCanInductMember";
import SignerPopupWrapper from "next-common/components/popupWithSigner/signerPopupWrapper";
import { useContextApi } from "next-common/context/api";
import useTxSubmission from "next-common/components/common/tx/useTxSubmission";
import { useDispatch } from "react-redux";
import {
  newSuccessToast,
  newErrorToast,
} from "next-common/store/reducers/toastSlice";
import { useConnectedAccount } from "next-common/context/connectedAccount";
import nextApi from "next-common/services/nextApi";
import { usePost } from "next-common/context/post";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { getApplicationId } from "next-common/utils/fellowship/application/detailConfig";
import { useArticleActions } from "next-common/sima/context/articleActions";

function InductButton({ address }) {
  const postId = getApplicationId(usePost());
  const apiPath = usePostApiPath();
  const { reloadPost } = useArticleActions();
  const isMounted = useMountedState();
  const [refreshing, setRefreshing] = useState(false);
  const dispatch = useDispatch();
  const api = useContextApi();
  const pallet = useCoreFellowshipPallet();
  const canInductMember = useFellowshipCanInductMember();

  const getTxFunc = useCallback(() => {
    if (api && address) {
      return api.tx[pallet].induct(address);
    }
  }, [api, address, pallet]);

  const onInBlock = useCallback(async () => {
    if (postId == null) return;
    if (isMounted()) setRefreshing(true);
    try {
      // Refresh the application that was signed, even if the user navigated away.
      const { error } = await nextApi.patch(
        `${apiPath}/${postId}/refresh-status`,
      );
      if (!isMounted()) return;
      if (error) {
        dispatch(newErrorToast(error.message));
        return;
      }
      dispatch(newSuccessToast("Induction transaction included"));
      await reloadPost();
    } catch (error) {
      if (isMounted()) dispatch(newErrorToast(error.message));
    } finally {
      if (isMounted()) setRefreshing(false);
    }
  }, [apiPath, dispatch, isMounted, postId, reloadPost]);

  const { doSubmit, isSubmitting, isWrapping } = useTxSubmission({
    getTxFunc,
    onInBlock,
  });

  return (
    <Tooltip
      content={!canInductMember && "Only available to members with rank >= 3"}
    >
      <SubmitButton
        size="small"
        disabled={!canInductMember || postId == null}
        loading={isSubmitting || isWrapping || refreshing}
        onClick={doSubmit}
      >
        Induct
      </SubmitButton>
    </Tooltip>
  );
}

function NotConnected() {
  return (
    <Tooltip content={"Connect with address first"}>
      <PrimaryButton size="small" disabled={true}>
        Induct
      </PrimaryButton>
    </Tooltip>
  );
}

export default function Induct({ address }) {
  const connectedAccount = useConnectedAccount();
  if (!connectedAccount) {
    return <NotConnected />;
  }

  return (
    <SignerPopupWrapper>
      <InductButton address={address} />
    </SignerPopupWrapper>
  );
}
