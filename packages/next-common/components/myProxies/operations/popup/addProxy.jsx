import { useState } from "react";
import { startCase } from "lodash-es";
import { normalizeName } from "next-common/utils/gov2/trackInfo";
import PopupWithSigner from "next-common/components/popupWithSigner";
import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import { useSignerAccount } from "next-common/components/popupWithSigner/context";
import { useContextApi } from "next-common/context/api";
// import AdvanceSettings from "next-common/components/summary/newProposalQuickStart/common/advanceSettings";
import useAddressComboField from "next-common/components/preImages/createPreimagePopup/fields/useAddressComboField";
import Select from "next-common/components/select";
import NumberInput from "next-common/lib/input/number";
import { InfoMessage } from "next-common/components/setting/styled";
import Link from "next-common/components/link";
import { useProxyTypeOptions } from "../../hooks/useProxyTypeOptions";
import { useDispatch } from "react-redux";
import { newSuccessToast } from "next-common/store/reducers/toastSlice";
import SignerWithBalance from "next-common/components/signerPopup/signerWithBalance";
import { isSameAddress } from "next-common/utils";
import { useTxBuilder } from "next-common/hooks/useTxBuilder";
import EstimatedGas from "next-common/components/estimatedGas";
import AdvanceSettings from "next-common/components/summary/newProposalQuickStart/common/advanceSettings";

export function DelayBlocksField({ value, setValue }) {
  const PROXY_WIKI_LINK =
    "https://wiki.polkadot.network/docs/learn-proxies#time-delayed-proxy";
  const PROMPT_CONTENT =
    "The proxy will announce its intended action immediately.";

  return (
    <div>
      <span className="text-textPrimary">Delay Blocks</span>
      <NumberInput
        className="mt-2"
        value={value}
        symbol="Blocks"
        controls={false}
        onValueChange={setValue}
      />
      <InfoMessage className="mt-2">
        <span className="text-textSecondary text14Medium">
          {PROMPT_CONTENT}&nbsp;
          <Link className="underline" href={PROXY_WIKI_LINK} target="_blank">
            Wiki
          </Link>
          ↗
        </span>
      </InfoMessage>
    </div>
  );
}

const selectClassName = "w-full !h-[40px] text14Medium";

function ProxyTypeSelector({ options, proxyType, setProxyType }) {
  const typeOptions = options.map((type) => ({
    value: type,
    label: type,
  }));

  return (
    <div>
      <div className="text-textPrimary text12Bold mb-3">Proxy Type</div>
      <Select
        small
        className={selectClassName}
        value={proxyType}
        options={typeOptions}
        onChange={({ value }) => {
          setProxyType(value);
        }}
      />
    </div>
  );
}

function trackOptions(api) {
  const tracks = api?.consts?.fellowshipReferenda?.tracks ?? [];
  return tracks.map((track) => {
    const [id, info] = Array.isArray(track) ? track : [track.id, track.info];
    const value = id.toNumber();
    const name = startCase(normalizeName(info.toJSON().name));
    return { value, label: `#${value} ${name}` };
  });
}

export function AddProxyFields({ previousButton }) {
  const api = useContextApi();
  const signerAccount = useSignerAccount();
  const address = signerAccount?.realAddress;
  const dispatch = useDispatch();
  const { value: proxyAccount, component: proxyAccountField } =
    useAddressComboField({ title: "Proxy Account" });
  const [proxyType, setProxyType] = useState("Any");
  const { options, isLoading } = useProxyTypeOptions();
  const [trackId, setTrackId] = useState();
  const isTrack = proxyType === "Track";
  const tracks = isTrack ? trackOptions(api) : [];
  const needsTrack = isTrack && !tracks.some(({ value }) => value === trackId);
  const validType = options.includes(proxyType);

  const delay = 0;

  const { getTxFuncForSubmit, getTxFuncForFee } = useTxBuilder(
    (toastError) => {
      if (!api || !address) {
        return;
      }

      if (!validType) {
        toastError("The proxy type is required");
        return;
      }

      if (needsTrack) {
        toastError("Select a Fellowship track");
        return;
      }

      if (!proxyAccount) {
        toastError("The proxy account is required");
        return;
      }

      if (isSameAddress(address, proxyAccount)) {
        toastError("Cannot set yourself as proxy");
        return;
      }

      const type = isTrack ? { Track: trackId } : proxyType;
      return api.tx.proxy.addProxy(proxyAccount, type, delay);
    },
    [
      api,
      address,
      proxyType,
      proxyAccount,
      delay,
      validType,
      needsTrack,
      isTrack,
      trackId,
    ],
  );

  const onFinalized = () => {
    dispatch(newSuccessToast("Added successfully"));
  };

  return (
    <>
      {!isLoading && (
        <ProxyTypeSelector
          options={options}
          proxyType={proxyType}
          setProxyType={(type) => {
            setProxyType(type);
            setTrackId(undefined);
          }}
        />
      )}
      {isTrack && (
        <div>
          <div className="text-textPrimary text12Bold mb-3">
            Fellowship Track
          </div>
          <Select
            small
            className={selectClassName}
            search
            maxDisplayItem={6}
            options={tracks}
            value={trackId}
            disabled={!tracks.length}
            placeholder={
              tracks.length
                ? "Select a track"
                : "No Fellowship tracks available"
            }
            onChange={({ value }) => setTrackId(value)}
          />
          <p className="text12Medium text-textSecondary mt-2">
            This proxy can only vote, place decision deposits and submit
            referenda on the selected track.
          </p>
        </div>
      )}
      {proxyAccountField}
      {/* <AdvanceSettings>
      <DelayBlocksField value={delay} setValue={setDelay} />
    </AdvanceSettings> */}
      <AdvanceSettings>
        <EstimatedGas getTxFunc={getTxFuncForFee} />
      </AdvanceSettings>
      <div className="flex justify-between">
        {previousButton}
        <TxSubmissionButton
          disabled={!validType || needsTrack}
          submissionKey={[proxyType, trackId, proxyAccount]}
          getTxFunc={getTxFuncForSubmit}
          onFinalized={onFinalized}
        />
      </div>
    </>
  );
}

// TODO: delay options
// TODO: advance settings
function PopupContent() {
  return (
    <div className="space-y-4">
      <SignerWithBalance />
      <AddProxyFields />
    </div>
  );
}

export default function AddProxyPopup({ onClose }) {
  return (
    <PopupWithSigner title="Add a proxy" onClose={onClose}>
      <PopupContent onClose={onClose} />
    </PopupWithSigner>
  );
}
