import React from "react";
import { usePostStateArgs, usePostState } from "../../../../context/post";
import { Gov2ReferendaTag } from "../../../tags/state/gov2";

export default function ReferendaState() {
  const state = usePostState();
  const args = usePostStateArgs();

  return <Gov2ReferendaTag state={state} args={args} />;
}
