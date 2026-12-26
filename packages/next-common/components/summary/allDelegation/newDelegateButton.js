import { useRefreshMyDelegations } from "next-common/utils/hooks/referenda/useFetchMyReferendaDelegations/query";
import { useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import SecondaryButton from "next-common/lib/button/secondary";
import { SystemPlus } from "@osn/icons/subsquare";
import { newSuccessToast } from "next-common/store/reducers/toastSlice";
import dynamicPopup from "next-common/lib/dynamic/popup";

const DelegatePopup = dynamicPopup(() =>
  import("next-common/components/gov2/delegatePopup"),
);

/**
 * @param {{
 * defaultTargetAddress?: string
 * targetDisabled?: boolean
 * } & ButtonProps} props
 */
export default function NewDelegateButton({
  defaultTargetAddress,
  targetDisabled,
  size = "small",
  ...props
}) {
  const dispatch = useDispatch();
  const refresh = useRefreshMyDelegations();
  const [showDelegatePopup, setShowDelegatePopup] = useState(false);

  const onDelegateInBlock = useCallback(() => {
    dispatch(newSuccessToast("Delegate success"));
  }, [dispatch]);

  return (
    <>
      <SecondaryButton
        size={size}
        iconLeft={<SystemPlus className="w-4 h-4" />}
        {...props}
        onClick={() => {
          setShowDelegatePopup(true);
        }}
      >
        {props.children || "Delegate"}
      </SecondaryButton>
      {showDelegatePopup && (
        <DelegatePopup
          defaultTargetAddress={defaultTargetAddress}
          targetDisabled={targetDisabled}
          onInBlock={onDelegateInBlock}
          onRefresh={refresh}
          onClose={() => setShowDelegatePopup(false)}
        />
      )}
    </>
  );
}
