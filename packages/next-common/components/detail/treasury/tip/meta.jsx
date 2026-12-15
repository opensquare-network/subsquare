import React from "react";
import { useOnchainData } from "../../../../context/post";
import PostMetaBase from "../../container/postMeta/metaBase";
import { TipTag } from "../../../tags/state/treasury";
import { getTipStateLabel } from "next-common/utils/treasury/tip/state";
import CommonTreasuryMetaItems from "../common/commonMetaItems";

export default function TipPostMeta() {
  const { state } = useOnchainData();

  return (
    <PostMetaBase state={<TipTag state={getTipStateLabel(state)} />}>
      <CommonTreasuryMetaItems />
    </PostMetaBase>
  );
}
