export function getDispatchError(dispatchError) {
  if (!dispatchError) return "Unknown error";
  let message = dispatchError.type || dispatchError.toString();

  if (dispatchError.isModule) {
    try {
      const mod = dispatchError.asModule;
      const error = dispatchError.registry.findMetaError(mod);

      message = `${error.section}.${error.name}`;
    } catch {
      // swallow
    }
  } else if (dispatchError.isToken) {
    message = `${dispatchError.type}.${dispatchError.asToken.type}`;
  }

  return message;
}

function failure(outcome, message, details) {
  return {
    type: "error",
    error: Object.assign(new Error(message), { outcome, ...details }),
  };
}

export function unknownResult(reason) {
  return failure(
    "unknown",
    reason + ". Check the on-chain result before retrying.",
  );
}

function dispatchFailure(error) {
  return failure("failed", "Extrinsic failed: " + getDispatchError(error));
}

// A successful outer dispatch can still contain an interrupted batch or a
// failed call executed by a proxy or multisig.
export function parseExecution(events, dispatchError) {
  const failed = events.find(
    ({ event }) =>
      event.section === "system" && event.method === "ExtrinsicFailed",
  );
  if (failed || dispatchError)
    return dispatchFailure(dispatchError ?? failed.event.data[0]);
  if (!events.length) return unknownResult("No execution events were found");

  for (const {
    event: { section, method, data },
  } of events) {
    if (section === "utility") {
      if (method === "BatchInterrupted") {
        const index = data[0]?.toNumber?.() ?? Number(data[0]);
        return failure(
          "interrupted",
          `Batch stopped at call ${index + 1}: ${getDispatchError(
            data[1],
          )}. Completed calls: ${index}. Check the remaining calls before retrying.`,
          { failedIndex: index },
        );
      }
      if (method === "ItemFailed" || method === "BatchCompletedWithErrors") {
        const reason =
          method === "ItemFailed" ? ": " + getDispatchError(data[0]) : "";
        return failure(
          "partial",
          `Batch completed with errors${reason}. Check which calls succeeded before retrying.`,
        );
      }
    }
    const result =
      section === "proxy" && method === "ProxyExecuted"
        ? data[0]
        : section === "multisig" && method === "MultisigExecuted"
        ? data[4]
        : null;
    if (result?.isErr) return dispatchFailure(result.asErr);
  }
}

export default function parseTxResult({
  status,
  events = [],
  dispatchError,
  internalError,
}) {
  if (status.isInvalid) return failure("failed", "Transaction is invalid.");
  if (status.isDropped)
    return failure("failed", "Transaction was dropped from the pool.");
  if (status.isUsurped) return unknownResult("Transaction was replaced");
  if (status.isFinalityTimeout)
    return unknownResult("Transaction finalization timed out");
  if (internalError)
    return unknownResult("Could not read the transaction receipt");
  if (!status.isInBlock && !status.isFinalized) return { type: "pending" };
  const failureResult = parseExecution(events, dispatchError);
  if (failureResult) return failureResult;
  const hash = status.isFinalized ? status.asFinalized : status.asInBlock;
  return {
    type: status.isFinalized ? "finalized" : "included",
    events,
    blockHash: hash?.toString(),
  };
}
