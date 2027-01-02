import { incPreImagesTrigger } from "next-common/store/reducers/preImagesSlice";
import { newSuccessToast } from "next-common/store/reducers/toastSlice";
import { useCallback, useMemo } from "react";
import { useDispatch } from "react-redux";
import { useCombinedPreimageHashes } from "next-common/hooks/usePreimageHashes";
import { isNil } from "lodash-es";
import { usePopupOnClose } from "next-common/context/popup";
import { useContextApi } from "next-common/context/api";

export default function useNewReferendumCells({
  notePreimageTx,
  pallet,
  proposalOrigin,
  onInBlock,
  encodedHash,
  encodedLength,
  enactment,
  preimageExists,
}) {
  const closeNewReferendumPopup = usePopupOnClose();
  const api = useContextApi();

  const getSubmitReferendaTx = useCallback(() => {
    if (!api || !proposalOrigin || !encodedHash) {
      return;
    }

    return api.tx[pallet].submit(
      proposalOrigin,
      {
        Lookup: {
          hash: encodedHash,
          len: encodedLength,
        },
      },
      enactment,
    );
  }, [api, encodedHash, encodedLength, enactment, pallet, proposalOrigin]);

  const dispatch = useDispatch();

  const cells = useMemo(() => {
    return [
      {
        getTxFunc: () => notePreimageTx,
        onInBlock: () => {
          dispatch(newSuccessToast("Preimage created"));
          dispatch(incPreImagesTrigger());
        },
        preimageExists,
        label: "Signing to create a preimage",
      },
      {
        getTxFunc: getSubmitReferendaTx,
        onInBlock,
        onSubmitted: () => {
          closeNewReferendumPopup?.();
        },
        label: "Signing to submit a OpenGov referendum",
      },
    ];
  }, [
    preimageExists,
    getSubmitReferendaTx,
    notePreimageTx,
    dispatch,
    onInBlock,
    closeNewReferendumPopup,
  ]);

  return {
    cells,
  };
}

export function usePreimageExists({ encodedHash }) {
  const { hashes: preimages } = useCombinedPreimageHashes();
  return useMemo(() => {
    if (isNil(encodedHash) || !preimages) {
      return false;
    }
    return preimages.some(({ data: [hash] }) => hash === encodedHash);
  }, [preimages, encodedHash]);
}
