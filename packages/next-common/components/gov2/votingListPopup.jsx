import PopupWithSigner from "next-common/components/popupWithSigner";
import { useCallerAddress } from "next-common/components/popupWithSigner/context";
import SignerWithBalance from "next-common/components/signerPopup/signerWithBalance";
import { isSameAddress } from "next-common/utils/isSameAddress";

// The list belongs to the account that opened it. Unmount the builder and
// submission button if the popup origin changes, even during a pending read.
function VotingListContent({ ownerAddress, children }) {
  const origin = useCallerAddress();
  if (!isSameAddress(ownerAddress, origin)) {
    return (
      <div role="alert" className="text14Medium text-textSecondary">
        The account has changed. Reopen the list for the selected account.
      </div>
    );
  }

  return (
    <>
      <SignerWithBalance noSwitchSigner />
      {children}
    </>
  );
}

export default function VotingListPopup({ ownerAddress, children, ...props }) {
  return (
    <PopupWithSigner {...props}>
      <VotingListContent ownerAddress={ownerAddress}>
        {children}
      </VotingListContent>
    </PopupWithSigner>
  );
}
