import DiscussionPostList from "next-common/components/postList/discussionPostList";
import { withCommonProps } from "next-common/lib";
import DiscussionsLayout from "next-common/components/layout/DiscussionsLayout";
import { useChain } from "next-common/context/chain";
import normalizeDiscussionListItem from "next-common/utils/viewfuncs/discussion/normalizeDiscussionListItem";
import { fetchListWithMenuActiveCounts } from "next-common/services/list";

export default function DiscussionsPage({ posts }) {
  const chain = useChain();
  const items = (posts.items || []).map((item) =>
    normalizeDiscussionListItem(chain, item),
  );

  const category = "Discussions";
  const seoInfo = { title: category, desc: category };

  return (
    <DiscussionsLayout seoInfo={seoInfo} title={category}>
      <DiscussionPostList
        titleCount={posts.total}
        items={items}
        pagination={{
          page: posts.page,
          pageSize: posts.pageSize,
          total: posts.total,
        }}
      />
    </DiscussionsLayout>
  );
}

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
