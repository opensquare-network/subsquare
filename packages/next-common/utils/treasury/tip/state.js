const labels = {
  NewTip: "Tipping",
  tip: "Tipping",
  Tipping: "Tipping",
  TipRetracted: "Retracted",
  TipClosed: "Closed",
  TipSlashed: "Slashed",
};

export function getTipStateLabel(state) {
  const name = state?.state ?? state?.name ?? state;
  if (typeof name !== "string" || !name) return "Unknown";
  return Object.hasOwn(labels, name) ? labels[name] : name;
}

export function isTerminalTipState(state) {
  return ["Closed", "Retracted", "Slashed", "Removed"].includes(
    getTipStateLabel(state),
  );
}

export function isTipFinished(tip) {
  return tip?.isFinal === true || isTerminalTipState(tip?.state);
}
