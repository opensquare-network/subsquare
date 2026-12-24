import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import { incPreImagesTrigger } from "next-common/store/reducers/preImagesSlice";
import { newSuccessToast } from "next-common/store/reducers/toastSlice";
import { useDispatch } from "react-redux";

export default function NotePreimageButton({ notePreimageTx, encodedHash }) {
  const dispatch = useDispatch();
  return (
    <TxSubmissionButton
      disabled={!notePreimageTx}
      getTxFunc={() => notePreimageTx}
      onInBlock={() => {
        dispatch(incPreImagesTrigger(encodedHash));
        dispatch(
          newSuccessToast(
            "Preimage created. Data will be refreshed in seconds.",
          ),
        );
      }}
    />
  );
}
