import { withCommonProps } from "next-common/lib";
import { fetchListWithMenuActiveCounts } from "next-common/services/list";
import DiscussionsPage from "@subsquare/next/pages/discussions";

export default DiscussionsPage;

export const getServerSideProps = withCommonProps(async (context) => {
  const { label } = context.query;
  const params = label ? { label } : {};

  const { list: posts, summaryProps } = await fetchListWithMenuActiveCounts(
    "posts",
    context,
    params,
  );

  return {
    props: {
      posts,
      ...summaryProps,
    },
  };
});
