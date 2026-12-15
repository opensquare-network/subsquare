export function getDemocracyStateArgs(state, timeline = []) {
  if ((state?.state ?? state?.name) !== "Executed") return null;
  const executed = timeline?.find(
    (item) => (item?.method ?? item?.name) === "Executed",
  );
  return getExecutionArgs(state.data?.[1] ?? executed?.args?.result);
}

export function getExecutionArgs(result) {
  if (typeof result === "boolean") return { isOk: result };
  if (result && typeof result === "object") {
    if (Object.hasOwn(result, "ok")) return { isOk: true };
    if (Object.hasOwn(result, "err")) return { isOk: false };
  }
  return null;
}
