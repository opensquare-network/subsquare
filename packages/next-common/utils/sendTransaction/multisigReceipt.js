import { isSameAddress } from "next-common/utils/isSameAddress";
import { unknownResult } from "./parseTxResult";

// Only a receipt for the wrapping multisig can prove that the inner call
// ran. A successful outer proxy dispatch alone is insufficient.
function outcome(events, address) {
  for (const { event } of events ?? []) {
    const { section, method, data } = event;
    if (section !== "multisig") continue;
    const index = method === "NewMultisig" ? 1 : 2;
    if (!isSameAddress(data?.[index]?.toString(), address)) continue;
    if (method === "NewMultisig" || method === "MultisigApproval")
      return "approval";
    // Dispatch errors are handled by parseExecution before this callback.
    if (method === "MultisigExecuted" && data[4]?.isOk === true)
      return "executed";
  }
}

// Validate before advancing a sequence. Both inclusion and finalization
// may arrive for the same unreadable receipt. Report the error only once.
export function withMultisigReceipt(options, multisig) {
  if (!multisig) return options;
  let failed = false;
  const onError = (error) => {
    if (failed) return;
    failed = true;
    options.onError(error);
  };
  const check = (callback) => (receipt) => {
    if (failed) return;
    const multisigOutcome = outcome(receipt?.events, multisig.multisigAddress);
    if (!multisigOutcome) {
      onError(unknownResult("Could not verify the multisig result").error);
      return;
    }
    callback({ ...receipt, multisigOutcome });
  };
  return {
    ...options,
    onInBlock: check(options.onInBlock),
    onFinalized: check(options.onFinalized),
    onError,
  };
}
