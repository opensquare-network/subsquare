import PopupWithSigner from "next-common/components/popupWithSigner";
import { useCallerAddress } from "next-common/components/popupWithSigner/context";
import SignerWithBalance from "next-common/components/signerPopup/signerWithBalance";
import { isSameAddress } from "next-common/utils/isSameAddress";

// Unmount the builder and submission button if the origin no longer matches
// the owner, even during a pending read.
function AccountBoundTxContent({ ownerAddress, children }) {
  const origin = useCallerAddress();
  if (!isSameAddress(ownerAddress, origin)) {
    return (
      <div role="alert" className="text14Medium text-textSecondary">
        The account has changed. Close this popup and try again with the
        original account.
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

export default function AccountBoundTxPopup({
  ownerAddress,
  children,
  ...props
}) {
  return (
    <PopupWithSigner {...props}>
      <AccountBoundTxContent ownerAddress={ownerAddress}>
        {children}
      </AccountBoundTxContent>
    </PopupWithSigner>
  );
}
