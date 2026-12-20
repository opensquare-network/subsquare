import useLegacyPreimage from "./preimages/legacy/useLegacyPreimage";

export default function usePreimage(hashOrBounded) {
  return useLegacyPreimage(hashOrBounded, "requestStatusFor");
}
