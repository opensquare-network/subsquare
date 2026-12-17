import { withCommonProps } from "next-common/lib";
import normalizeAllianceMotion from "next-common/utils/viewfuncs/alliance/allianceMotion";
import AllianceMotionsPostList from "../../../components/postList/allianceMotionsPostList";
import ListLayout from "next-common/components/layout/ListLayout";
import { fetchListWithMenuActiveCounts } from "next-common/services/list";

export default function MotionsPage({ motions }) {
  const items = motions.items.map((item) => normalizeAllianceMotion(item));

  const seoInfo = {
    title: "Alliance motions",
    desc: "Alliance motions",
  };

  return (
    <ListLayout seoInfo={seoInfo} title={seoInfo.title}>
      <AllianceMotionsPostList items={items} pagination={motions} />
    </ListLayout>
  );
}

export const getServerSideProps = withCommonProps(async (context) => {
  const { list: motions, summaryProps } = await fetchListWithMenuActiveCounts(
    "alliance/motions",
    context,
  );

  return {
    props: {
      motions,
      ...summaryProps,
    },
  };
});
