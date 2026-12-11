export default function isMotionEnded(motion) {
  const { state, name } = motion?.state || {};
  return ["Closed", "Approved", "Executed", "Disapproved"].includes(
    state || name,
  );
}
