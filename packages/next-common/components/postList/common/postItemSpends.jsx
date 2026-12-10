import PostListTreasuryAllSpends from "next-common/components/postList/treasuryAllSpends";

export default function PostItemSpends({ spends, showFaitPrice }) {
  if (!spends?.length) {
    return null;
  }

  return (
    <PostListTreasuryAllSpends
      allSpends={spends}
      showFaitPrice={showFaitPrice}
    />
  );
}
