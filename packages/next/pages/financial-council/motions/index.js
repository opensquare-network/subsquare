import FinancialCouncilMotionPostList from "next-common/components/postList/financialCouncilMotionPostList";
import { withCommonProps } from "next-common/lib";
import { toFinancialMotionsListItem } from "next-common/utils/viewfuncs";
import ListLayout from "next-common/components/layout/ListLayout";
import { fetchListWithMenuActiveCounts } from "next-common/services/list";

export default function MotionsPage({ motions }) {
  const items = (motions.items || []).map((item) =>
    toFinancialMotionsListItem(item),
  );
  const title = "Financial Motions";
  const seoInfo = { title, desc: title };

  return (
    <ListLayout
      seoInfo={seoInfo}
      title={title}
      description="Financial council motions"
    >
      <FinancialCouncilMotionPostList
        titleCount={motions.total}
        items={items}
        pagination={{
          page: motions.page,
          pageSize: motions.pageSize,
          total: motions.total,
        }}
      />
    </ListLayout>
  );
}

export const getServerSideProps = withCommonProps(async (context) => {
  const { list: motions, summaryProps } = await fetchListWithMenuActiveCounts(
    "financial-motions",
    context,
  );

  return {
    props: {
      motions,
      ...summaryProps,
    },
  };
});
