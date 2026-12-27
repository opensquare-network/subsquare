import { useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import PopupWithSigner from "next-common/components/popupWithSigner";
import {
  usePopupParams,
  useSignerAccount,
} from "next-common/components/popupWithSigner/context";
import Signer from "next-common/components/popup/fields/signerField";
import AddressComboWithContactsField from "next-common/components/addressComboWithContacts/field";
import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import AdvanceSettings from "next-common/components/summary/newProposalQuickStart/common/advanceSettings";
import EstimatedGas from "next-common/components/estimatedGas";
import { useAssetHubApi } from "next-common/hooks/chain/useAssetHubApi";
import { useAssetHubChain } from "next-common/hooks/useAssetHubChain";
import { invalidateCollectionItems } from "next-common/services/nft/collectionItems";
import { newSuccessToast } from "next-common/store/reducers/toastSlice";
import { isSameAddress } from "next-common/utils";
import { invalidateNftCollections } from "./useAccountNftCollections";

function PopupContent() {
  const { collectionId, itemId } = usePopupParams();
  const api = useAssetHubApi();
  const chain = useAssetHubChain();
  const signerAccount = useSignerAccount();
  const address = signerAccount?.realAddress;
  const dispatch = useDispatch();

  const [transferToAddress, setTransferToAddress] = useState("");

  const getTxFunc = useCallback(() => {
    if (!api) {
      throw new Error("Asset Hub network is not connected yet");
    }

    if (!transferToAddress) {
      throw new Error("Please enter the recipient address");
    }

    if (isSameAddress(transferToAddress, address)) {
      throw new Error("Cannot transfer to self");
    }

    // On-chain call signature: Nfts.transfer(collection, item, dest)
    return api.tx.nfts.transfer(collectionId, itemId, transferToAddress);
  }, [api, transferToAddress, address, collectionId, itemId]);

  const refreshOwnership = useCallback(() => {
    invalidateCollectionItems(chain, collectionId);
    invalidateNftCollections(chain);
  }, [chain, collectionId]);

  const onInBlock = useCallback(() => {
    refreshOwnership();
    dispatch(newSuccessToast("Transfer successfully"));
  }, [dispatch, refreshOwnership]);

  return (
    <>
      <div className="text14Medium text-textSecondary">
        Collection #{collectionId} · Item #{itemId}
      </div>
      <Signer />
      <AddressComboWithContactsField
        title="To"
        address={transferToAddress}
        setAddress={setTransferToAddress}
      />
      <AdvanceSettings>
        <EstimatedGas getTxFunc={getTxFunc} />
      </AdvanceSettings>
      <TxSubmissionButton
        api={api}
        title="Confirm"
        submissionKey={[
          collectionId?.toString(),
          itemId?.toString(),
          transferToAddress,
        ]}
        getTxFunc={getTxFunc}
        onInBlock={onInBlock}
        onFinalized={refreshOwnership}
      />
    </>
  );
}

export default function NftTransferPopup(props) {
  return (
    <PopupWithSigner title="Transfer NFT" {...props}>
      <PopupContent />
    </PopupWithSigner>
  );
}
