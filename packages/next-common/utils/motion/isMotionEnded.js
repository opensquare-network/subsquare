const finalStates = new Set(["Closed", "Approved", "Executed", "Disapproved"]);

export function getMotionStatus(motion) {
  const state = motion?.onchainData?.state ?? motion?.state;
  return typeof state === "string"
    ? state
    : state?.state ?? state?.name ?? motion?.status;
}

export default function isMotionEnded(motion) {
  return (
    motion?.onchainData?.isFinal === true ||
    motion?.isFinal === true ||
    finalStates.has(getMotionStatus(motion))
  );
}
