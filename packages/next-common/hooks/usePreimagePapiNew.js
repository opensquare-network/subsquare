import usePapiPreimage from "./preimages/papi/usePapiPreimage";

export default function usePreimagePapi(hashOrBounded) {
  return usePapiPreimage(hashOrBounded, "RequestStatusFor");
}
