import { useEffect, useMemo } from "react";
import { getProfileCategories } from "next-common/utils/consts/profile";
import { useRouter } from "next/router";
import { useChain } from "next-common/context/chain";
import List from "./list";
import Categories from "./categories";
import { usePageProps } from "next-common/context/page";
import { tryConvertToEvmAddress } from "next-common/utils/mixedChainUtil";
import {
  getPostedPathname,
  getPostedRoute,
  resolvePostedCategory,
} from "./categorySelection";

export default function Posted({ postListLoaders }) {
  const { route, userSummary: summary, id } = usePageProps();
  const maybeEvmAddress = useMemo(() => tryConvertToEvmAddress(id), [id]);

  const overview = useMemo(
    () => ({
      ...summary,
      collectives: {
        councilMotions: summary?.council?.motions ?? 0,
        techCommProposals: summary?.techComm?.proposals ?? 0,
      },
      discussions: {
        posts: summary?.discussions ?? 0,
        comments: summary?.comments ?? 0,
        polkassemblyDiscussions: summary?.polkassemblyDiscussions ?? 0,
      },
    }),
    [summary],
  );

  const chain = useChain();
  const categories = useMemo(() => getProfileCategories(chain), [chain]);
  const router = useRouter();
  const asPath = router.asPath;
  const postedRoute = getPostedRoute({
    asPath,
    queryParams: router.query?.params,
    ssrRoute: route,
  });
  const [firstCategory, secondCategory] =
    resolvePostedCategory({
      postedRoute,
      categories,
      overview,
    }) ?? [];
  const canonicalPathname = secondCategory
    ? getPostedPathname(maybeEvmAddress, secondCategory)
    : null;

  useEffect(() => {
    if (!canonicalPathname) {
      return;
    }
    const currentPath = (asPath || "").split(/[?#]/)[0];
    if (currentPath === canonicalPathname) {
      return;
    }
    router.push({ pathname: canonicalPathname }, undefined, { shallow: true });
  }, [asPath, canonicalPathname, router]);

  if (!firstCategory || !secondCategory) {
    return null;
  }

  const listKey = `${firstCategory.id}/${secondCategory.id}`;
  const selectCategory = (_firstCategory, nextSecondCategory) => {
    if (!nextSecondCategory) {
      return;
    }
    const pathname = getPostedPathname(maybeEvmAddress, nextSecondCategory);
    const currentPath = (asPath || "").split(/[?#]/)[0];
    if (currentPath === pathname) {
      return;
    }
    router.push({ pathname }, undefined, { shallow: true });
  };

  return (
    <>
      <Categories
        categories={categories}
        firstCategory={firstCategory}
        secondCategory={secondCategory}
        overview={overview}
        onSelectCategory={selectCategory}
      />
      <List
        key={listKey}
        listKey={listKey}
        id={id}
        secondCategory={secondCategory}
        postListLoaders={postListLoaders}
      />
    </>
  );
}
