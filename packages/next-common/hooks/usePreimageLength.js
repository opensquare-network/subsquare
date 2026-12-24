import { isValidPreimageHash } from "next-common/utils";
import useSubStorage from "./common/useSubStorage";

export default function usePreimageLength(preimageHash) {
  const skip = !isValidPreimageHash(preimageHash);
  const legacy = useSubStorage("preimage", "statusFor", [preimageHash], {
    skip,
  });
  const current = useSubStorage(
    "preimage",
    "requestStatusFor",
    [preimageHash],
    { skip },
  );

  if (legacy.loading) return;
  const status =
    legacy.result?.unwrapOr(null) ?? current.result?.unwrapOr(null);
  // Requested preimages store an optional length, named maybeLen on newer runtimes.
  const length = status?.value?.len ?? status?.value?.maybeLen;
  if (length?.unwrapOr) return length.unwrapOr(null)?.toString();
  return length?.toString();
}
