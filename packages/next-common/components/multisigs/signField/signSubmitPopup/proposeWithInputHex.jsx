import Input from "next-common/lib/input";
import { GreyPanel } from "next-common/components/styled/containers/greyPanel";
import CallTree from "next-common/components/proposal/callTree";
import { useMultisigSignContext } from "./context";

export function InvalidCallPrompt({ content }) {
  return (
    <GreyPanel className="justify-start gap-x-2 text14Medium py-2.5 px-4 max-w-full text-red500 bg-red100">
      {content}
    </GreyPanel>
  );
}

export default function ProposeWithInputHex() {
  const { inputHex, setInputHex, call, isLoading, formType } =
    useMultisigSignContext();
  return (
    <div className="flex flex-col space-y-2">
      <div className="text-textPrimary text14Bold">Call Hex</div>
      <Input
        placeholder="Enter call hex, e.g. 0x1234"
        value={inputHex}
        onChange={(e) => setInputHex(e.target.value)}
      />
      {formType === "input" &&
        inputHex &&
        (call || isLoading ? (
          <CallTree call={call} isLoading={isLoading} />
        ) : (
          <InvalidCallPrompt content="Invalid call hex" />
        ))}
    </div>
  );
}
