import { ExtrinsicFieldWithLoading } from "next-common/components/popup/fields/extrinsicField";
import { useMultisigSignContext } from "./context";
import { InvalidCallPrompt } from "./proposeWithInputHex";
import CallHash from "../../actions/composeCallPopup/callHash";

export default function ProposeWithExtrinsic() {
  const { setExtrinsic, extrinsicHash, callHash } = useMultisigSignContext();
  return (
    <div className="flex flex-col space-y-4">
      <ExtrinsicFieldWithLoading
        label="Propose"
        defaultSectionName="system"
        defaultMethodName="setCode"
        setValue={setExtrinsic}
      />
      <CallHash callHash={extrinsicHash} />
      {extrinsicHash && extrinsicHash !== callHash && (
        <InvalidCallPrompt content="Invalid call" />
      )}
    </div>
  );
}
