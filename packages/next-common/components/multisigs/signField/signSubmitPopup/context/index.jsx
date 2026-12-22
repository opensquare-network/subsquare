import { createContext, useContext, useState, useMemo } from "react";
import { useContextApi } from "next-common/context/api";
import useCallFromHex from "next-common/utils/hooks/useCallFromHex";
import useMultisigExtrinsic from "../../../useMultisigExtrinsic";

const MultisigSignContext = createContext(null);

export default function MultisigSignProvider({ children, multisig }) {
  const api = useContextApi();
  const [formType, setFormType] = useState("input");
  const [inputHex, setInputHex] = useState("");
  const {
    extrinsic,
    callHash: extrinsicHash,
    setExtrinsic,
  } = useMultisigExtrinsic();
  const { callHex, callHash } = multisig;
  const { call: decoded, isLoading } = useCallFromHex(callHex || inputHex);
  const decodedHash = useMemo(
    () => decoded && api.registry.hash(decoded.toHex()).toHex(),
    [api, decoded],
  );
  const editing = !callHex && formType === "set";
  const hash = editing ? extrinsicHash : decodedHash;
  const call =
    callHash && hash === callHash ? (editing ? extrinsic : decoded) : null;

  return (
    <MultisigSignContext.Provider
      value={{
        formType,
        setFormType,
        inputHex,
        setInputHex,
        setExtrinsic,
        extrinsicHash,
        call,
        isLoading,
        callHex,
        callHash,
      }}
    >
      {children}
    </MultisigSignContext.Provider>
  );
}

export function useMultisigSignContext() {
  return useContext(MultisigSignContext);
}
