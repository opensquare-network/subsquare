import { usePostState } from "next-common/context/post";
import ClaimedInfo from "./ClaimedInfo";
export { default } from "./claim";

export function ChildBountyClaimed() {
  const state = usePostState();
  if ("Claimed" === state) {
    return <ClaimedInfo />;
  } else {
    return null;
  }
}
