import { useCallback } from "react";
import { newSuccessToast } from "next-common/store/reducers/toastSlice";
import { useDispatch } from "react-redux";
import useMultisigRefresh from "../../useMultisigRefresh";

export function useMultisigListFetchFunc() {
  const dispatch = useDispatch();
  const refresh = useMultisigRefresh();
  return useCallback(() => {
    dispatch(newSuccessToast("Multisig status will be updated in seconds"));
    refresh();
  }, [dispatch, refresh]);
}
