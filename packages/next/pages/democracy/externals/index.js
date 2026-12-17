import DemocracyExternalProposalsPostList from "next-common/components/postList/democracyExternalProposalsPostList";
import { withCommonProps } from "next-common/lib";
import businessCategory from "next-common/utils/consts/business/category";
import normalizeExternalListItem from "next-common/utils/viewfuncs/democracy/normliazeExternalListItem";
import ListLayout from "next-common/components/layout/ListLayout";
import DemocracySummary from "next-common/components/summary/democracySummary";
import { fetchListWithOverviewSummary } from "next-common/services/list";

export default function DemocracyExternalsPage({ externals, chain, summary }) {
  const items = (externals.items || []).map((item) =>
    normalizeExternalListItem(chain, item),
  );
  const category = businessCategory.democracyExternals;
  const seoInfo = { title: category, desc: category };

  return (
    <ListLayout
      seoInfo={seoInfo}
      title={category}
      description="Democracy uses public proposal, external proposal and referenda to manage the governance process."
      summary={<DemocracySummary summary={summary} />}
    >
      <DemocracyExternalProposalsPostList
        titleCount={externals.total}
        items={items}
        pagination={{
          page: externals.page,
          pageSize: externals.pageSize,
          total: externals.total,
        }}
      />
    </ListLayout>
  );
}

export const getServerSideProps = withCommonProps(async (context) => {
  const chain = process.env.CHAIN;

  const { list: externals, summaryProps } = await fetchListWithOverviewSummary(
    "democracy/externals",
    context,
  );

  return {
    props: {
      chain,
      externals,
      ...summaryProps,
    },
  };
});
