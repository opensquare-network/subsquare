import PopupWithSigner from "next-common/components/popupWithSigner";
import {
  usePopupParams,
  useSignerAccount,
} from "next-common/components/popupWithSigner/context";
import { useCallback, useMemo, useState } from "react";
import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import { useDispatch } from "react-redux";
import { newSuccessToast } from "next-common/store/reducers/toastSlice";
import { useContextApi } from "next-common/context/api";
import { useTransferAmount } from "next-common/components/popup/fields/useTransferAmount";
import AddressComboWithContactsField from "next-common/components/addressComboWithContacts/field";
import Signer from "next-common/components/popup/fields/signerField";
import { isSameAddress } from "next-common/utils";
import AdvanceSettings from "next-common/components/summary/newProposalQuickStart/common/advanceSettings";
import EstimatedGas from "next-common/components/estimatedGas";
import useSubscribeMultiAccounts from "next-common/utils/hooks/useSubscribeMultiAccounts";
import AssetReadError from "../assetReadError";

function readTransferable(account) {
  if (account?.isNone) return "0";
  if (!account?.isSome) return null;
  try {
    const { balance, status } = account.unwrap();
    if (status?.isFrozen || status?.isBlocked) return "0";
    const value = balance?.toString();
    return /^\d+$/.test(value) ? value : null;
  } catch {
    return null;
  }
}

function PopupContent({ foreign }) {
  const { asset } = usePopupParams();
  const api = useContextApi();
  const signerAccount = useSignerAccount();
  const address = signerAccount?.realAddress;
  const dispatch = useDispatch();
  const pallet = foreign ? "foreignAssets" : "assets";
  const storageKey = foreign ? asset.storageLocation : asset.assetId;
  const assetId = foreign ? asset.location : asset.assetId;
  const keys = useMemo(
    () => (address && storageKey != null ? [[storageKey, address]] : null),
    [storageKey, address],
  );
  const { accounts, failed, retry } = useSubscribeMultiAccounts(
    api?.query?.[pallet]?.account,
    keys,
    api,
  );
  const transferrable = readTransferable(accounts?.[0]);
  const unavailable = failed || (!!accounts && transferrable == null);
  const {
    getCheckedValue: getCheckedTransferAmount,
    component: transferAmountField,
    amount,
    balanceReady,
  } = useTransferAmount({
    transferrable,
    isLoading: !unavailable && transferrable == null,
    decimals: asset.decimals,
    symbol: asset.symbol,
  });

  const [transferToAddress, setTransferToAddress] = useState("");

  const getTxFunc = useCallback(() => {
    if (!transferToAddress) {
      throw new Error("Please enter the recipient address");
    }

    if (isSameAddress(transferToAddress, address)) {
      throw new Error("Cannot transfer to self");
    }

    const amount = getCheckedTransferAmount();

    return api.tx[pallet].transfer(assetId, transferToAddress, amount);
  }, [
    api,
    pallet,
    assetId,
    address,
    transferToAddress,
    getCheckedTransferAmount,
  ]);

  const onInBlock = useCallback(() => {
    dispatch(newSuccessToast("Transfer successfully"));
  }, [dispatch]);

  return (
    <>
      <Signer />
      <AddressComboWithContactsField
        title="To"
        address={transferToAddress}
        setAddress={setTransferToAddress}
      />
      {transferAmountField}
      {unavailable && <AssetReadError retry={retry} foreign={foreign} />}
      <AdvanceSettings>
        <EstimatedGas getTxFunc={getTxFunc} />
      </AdvanceSettings>
      <div className="flex justify-end">
        <TxSubmissionButton
          title="Confirm"
          disabled={!balanceReady}
          submissionKey={[pallet, assetId, transferToAddress, amount]}
          getTxFunc={getTxFunc}
          onInBlock={onInBlock}
        />
      </div>
    </>
  );
}

export default function AssetTransferPopup({ foreign = false, ...props }) {
  return (
    <PopupWithSigner title="Transfer" {...props}>
      <PopupContent foreign={foreign} />
    </PopupWithSigner>
  );
}
