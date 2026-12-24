import { useState } from "react";
import usePreimageLength from "next-common/hooks/usePreimageLength";

export default function usePreimageLengthInput(
  hash,
  initialHash,
  initialLength,
) {
  const [edited, setEdited] = useState();
  const supplied = hash === initialHash ? initialLength : undefined;
  // An explicitly cleared field is still a user edit.
  const value = edited ?? supplied;
  const automatic = usePreimageLength(value == null ? hash : undefined);
  return [value ?? automatic ?? "", setEdited];
}
