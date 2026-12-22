import {
  fetchMultisigList10Times,
  fetchMultisigsCount10Times,
} from "next-common/components/multisigs/common";
import { useSignerAccount } from "next-common/components/popupWithSigner/context";
import { useChain } from "next-common/context/chain";
import { selectMultisig } from "next-common/store/reducers/multisigSlice";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { useCallback } from "react";

import { useSelector, useDispatch } from "react-redux";

export default function useRefreshMyMultisig() {
  const chain = useChain();
  const signerAccount = useSignerAccount();
  const dispatch = useDispatch();
  const address = useRealAddress();
  const page = useSelector(
    (state) => selectMultisig(state, chain, address).page,
  );

  const refreshMyMultisig = useCallback(() => {
    if (signerAccount?.multisig) {
      fetchMultisigList10Times(dispatch, chain, address, page);
      fetchMultisigsCount10Times(dispatch, chain, address);
    }
  }, [signerAccount?.multisig, dispatch, chain, address, page]);

  return {
    refreshMyMultisig,
  };
}
