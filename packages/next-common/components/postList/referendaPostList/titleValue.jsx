import getProposalAmount from "next-common/utils/post/getProposalAmount";
import {
  PostItemAmount,
  PostItemProposalMethod,
  PostItemSpends,
} from "next-common/components/postList/common";

export default function ReferendumPostItemTitleValue({ data, showFaitPrice }) {
  const { amount, spends } = getProposalAmount(data);

  if (amount != null) {
    return (
      <PostItemAmount
        amount={amount}
        blockHeight={data.indexer?.blockHeight}
        showFaitPrice={showFaitPrice}
      />
    );
  }

  if (spends) {
    return <PostItemSpends spends={spends} showFaitPrice={showFaitPrice} />;
  }

  return <PostItemProposalMethod method={data.onchainData?.proposal?.method} />;
}
