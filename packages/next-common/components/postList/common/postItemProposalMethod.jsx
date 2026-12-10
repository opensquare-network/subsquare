import { TitleExtra } from "next-common/components/postList/styled";

export default function PostItemProposalMethod({ method }) {
  if (!method) {
    return null;
  }

  return <TitleExtra>{method}</TitleExtra>;
}
