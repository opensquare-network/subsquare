import { VotingErrorNotice } from "next-common/components/myvotes/democracy/votingError";
import DemocracyReferendaPostList from "next-common/components/postList/democracyReferendaPostList";
import { withCommonProps } from "next-common/lib";
import normalizeReferendaListItem from "next-common/utils/viewfuncs/democracy/normalizeReferendaListItem";
import DemocracyReferendaLayout from "next-common/components/layout/democracyLayout/referenda";
import { fetchListWithOverviewSummary } from "next-common/services/list";
import useVoteMarks from "next-common/components/postList/democracyReferendaPostList/useVoteMarks";

export default function DemocracyReferendaPage({ posts, chain, summary }) {
  const items = (posts.items || []).map((item) =>
    normalizeReferendaListItem(chain, item),
  );
  const { marks, status, retry } = useVoteMarks(items);
  const title = "Democracy Referenda";
  const seoInfo = { title, desc: title };

  return (
    <DemocracyReferendaLayout
      title={title}
      seoInfo={seoInfo}
      summaryData={summary}
    >
      <VotingErrorNotice status={status} retry={retry} />
      <DemocracyReferendaPostList
        voteMarks={marks}
        titleCount={posts.total}
        items={items}
        pagination={{
          page: posts.page,
          pageSize: posts.pageSize,
          total: posts.total,
        }}
      />
    </DemocracyReferendaLayout>
  );
}

export const getServerSideProps = withCommonProps(async (context) => {
  const chain = process.env.CHAIN;

  const { list: posts, summaryProps } = await fetchListWithOverviewSummary(
    "democracy/referendums",
    context,
  );

  return {
    props: {
      chain,
      posts,
      ...summaryProps,
    },
  };
});
