// used for collective timeline executed item
import { capitalize } from "lodash-es";

export default function getMotionExecutedResult(dispatchResult) {
  if (typeof dispatchResult === "boolean") {
    return { Result: dispatchResult ? "Succeed" : "Fail" };
  }

  if (dispatchResult == null) return;
  if (Object.hasOwn(dispatchResult, "ok")) {
    return { Result: "Succeed" };
  }

  if (Object.hasOwn(dispatchResult, "err")) {
    const error = dispatchResult.err;
    const reason =
      typeof error === "string" ? error : Object.keys(error ?? {})[0];
    return {
      Result: reason ? `Error: ${capitalize(reason)}` : "Fail",
    };
  }
}

export function isMotionExecutedSucceed(dispatchResult) {
  if (typeof dispatchResult === "boolean") {
    return dispatchResult;
  } else {
    return Object.hasOwn(dispatchResult ?? {}, "ok");
  }
}

export function getMotionStateArgs(post) {
  // Indexed posts can flatten the execution result to just "Executed".
  const state = post?.onchainData?.state ?? post?.state ?? post?.status;
  const timeline = post?.onchainData?.timeline;
  const name = typeof state === "string" ? state : state?.state ?? state?.name;
  if (name !== "Executed") return null;
  const result =
    state?.data?.[1] ??
    timeline?.find((item) => (item?.method ?? item?.name) === "Executed")?.args
      ?.dispatchResult;
  if (result == null) return typeof state === "string" ? { isOk: true } : null;
  return { isOk: isMotionExecutedSucceed(result) };
}
