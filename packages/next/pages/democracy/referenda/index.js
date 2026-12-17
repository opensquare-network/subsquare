import DemocracyReferendaPostList from "next-common/components/postList/democracyReferendaPostList";
import { withCommonProps } from "next-common/lib";
import businessCategory from "next-common/utils/consts/business/category";
import normalizeReferendaListItem from "next-common/utils/viewfuncs/democracy/normalizeReferendaListItem";
import DemocracyReferendaLayout from "next-common/components/layout/democracyLayout/referenda";
import { fetchListWithOverviewSummary } from "next-common/services/list";
import useSubMyDemocracyVoting from "next-common/components/myvotes/democracy/useSubMyDemocracyVoting";

export default function DemocracyReferendaPage({ posts, chain, summary }) {
  useSubMyDemocracyVoting();

  const items = (posts.items || []).map((item) =>
    normalizeReferendaListItem(chain, item),
  );
  const category = businessCategory.democracyReferenda;
  const seoInfo = {
    title: category,
    desc: category,
  };

  return (
    <DemocracyReferendaLayout
      title={category}
      seoInfo={seoInfo}
      summaryData={summary}
    >
      <DemocracyReferendaPostList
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
