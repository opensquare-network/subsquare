import { useRouter } from "next/router";
import { usePageProps } from "next-common/context/page";
import ProfileLayout from "next-common/components/layout/ProfileLayout";
import TabsList from "next-common/components/tabs/list";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import { discussionCategory } from "next-common/utils/consts/profile/categories/discussion";
import ProfileHeaderWithBanner from "./header";
import { PublicProfileUserProvider } from "./header/context/profileUserInfoContext";
import BioContainer from "./bio/bioContainer";
import List from "./posted/list";
import { getPostedPathname, getPostedRoute } from "./posted/categorySelection";

// Only discussions and comments are indexed by user ID without a linked wallet.
const categories = discussionCategory.children.filter(
  ({ id }) => id === "posts" || id === "comments",
);

export default function Web2Profile() {
  const { id, user, userSummary, route } = usePageProps();
  const router = useRouter();
  const postedRoute = getPostedRoute({
    asPath: router.asPath,
    queryParams: router.query?.params,
    ssrRoute: route,
  });
  const counts = {
    posts: userSummary.discussions ?? 0,
    comments: userSummary.comments ?? 0,
  };
  const selected =
    categories.find((item) => item.routePath === postedRoute) ??
    categories.find((item) => counts[item.id] > 0) ??
    categories[0];
  const tabs = categories.map((item) => ({
    value: item.id,
    label: item.name,
    activeCount: counts[item.id],
    active: item === selected,
    url: getPostedPathname(id, item),
    shallow: true,
    scroll: false,
  }));

  return (
    <PublicProfileUserProvider user={user}>
      <ProfileLayout
        title={user.username}
        pageHeader={<ProfileHeaderWithBanner />}
        header={
          <div className="px-6 space-y-2 max-sm:text-center">
            <h1 className="text20Bold text-textPrimary">{user.username}</h1>
            <BioContainer />
          </div>
        }
      >
        <SecondaryCard>
          <h2 className="text16Bold text-textPrimary mb-4">Posted</h2>
          <TabsList tabs={tabs} />
        </SecondaryCard>
        <List
          id={id}
          firstCategory={discussionCategory}
          secondCategory={selected}
        />
      </ProfileLayout>
    </PublicProfileUserProvider>
  );
}
