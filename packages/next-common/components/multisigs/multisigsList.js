import { useWindowWidthContext } from "next-common/context/windowSize";
import DesktopList from "./desktop";
import MobileList from "./mobile";
import { useDispatch, useSelector } from "react-redux";
import { useChain } from "next-common/context/chain";
import { useEffect, useCallback } from "react";
import {
  fetchMyMultisigs,
  myMultisigsSelector,
  selectMultisig,
} from "next-common/store/reducers/multisigSlice";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import usePaginationComponent from "next-common/components/pagination/usePaginationComponent";
import { CallPopupInContext } from "next-common/components/multisigs/callPopup";
import SignSubmitPopupInContext from "next-common/components/multisigs/signField/signSubmitPopup";
import SignApprovePopupInContext from "next-common/components/multisigs/signField/signApprovePopup";
import SignCancelPopupInContext from "next-common/components/multisigs/signField/signCancelPopup";

export default function MultisigsList() {
  const width = useWindowWidthContext();
  const dispatch = useDispatch();
  const chain = useChain();
  const realAddress = useRealAddress();
  const history = useSelector((state) =>
    selectMultisig(state, chain, realAddress),
  );
  const { page: selectedPage, component: pageComponent } =
    usePaginationComponent(history.myMultisigs?.total ?? 0, history.pageSize);
  const page =
    Number.isInteger(selectedPage) && selectedPage > 0 ? selectedPage : 1;
  const data = useSelector((state) =>
    myMultisigsSelector(state, chain, realAddress),
  );
  const multisigs = data?.page === page ? data.items : null;
  const isLoading = !!realAddress && !multisigs;
  const List = width > 1024 ? DesktopList : MobileList;

  const fetchMyMultisigsData = useCallback(() => {
    if (realAddress) {
      dispatch(fetchMyMultisigs(chain, realAddress, page));
    }
  }, [dispatch, chain, realAddress, page]);

  useEffect(() => {
    fetchMyMultisigsData();
  }, [fetchMyMultisigsData]);

  return (
    <>
      {!multisigs && history.page === page && history.listFailed ? (
        <div role="alert">
          Failed to load multisigs.{" "}
          <button
            type="button"
            className="underline"
            onClick={fetchMyMultisigsData}
          >
            Retry
          </button>
        </div>
      ) : (
        <List multisigs={multisigs ?? []} isLoading={isLoading} />
      )}
      {pageComponent}
      <CallPopupInContext />
      <SignSubmitPopupInContext />
      <SignApprovePopupInContext />
      <SignCancelPopupInContext />
    </>
  );
}
