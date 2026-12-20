import useLegacyPreimage from "./preimages/legacy/useLegacyPreimage";

export default function useOldPreimage(hashOrBounded) {
  return useLegacyPreimage(hashOrBounded, "statusFor");
}
