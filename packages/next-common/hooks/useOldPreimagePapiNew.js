import usePapiPreimage from "./preimages/papi/usePapiPreimage";

export default function useOldPreimagePapi(hashOrBounded) {
  return usePapiPreimage(hashOrBounded, "StatusFor");
}
