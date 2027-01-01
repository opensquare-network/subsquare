import { withCommonProps } from "next-common/lib";
import getTrackTitle from "next-common/utils/gov2/getTrackTitle";
import { isTrackId } from "next-common/utils/routeParams";
import { backendApi } from "next-common/services/nextApi";
import {
  ambassadorTrackReferendaApi,
  ambassadorTrackReferendaSummaryApi,
  ambassadorTracksApi,
} from "next-common/services/url";
import { fetchOpenGovTracksProps } from "next-common/services/serverSide";
import { EmptyList } from "next-common/utils/constants";
import { isEmpty, startCase } from "lodash-es";
import normalizeAmbassadorReferendaListItem from "next-common/utils/gov2/list/normalizeAmbassadorReferendaListItem";
import ListLayout from "next-common/components/layout/ListLayout";
import Gov2TrackSummary from "next-common/components/summary/gov2TrackSummary";
import AmbassadorReferendaPostList from "next-common/components/postList/ambassadorReferendaPostList";
import CollectivesProvider from "next-common/context/collectives/collectives";
import { usePageProps } from "next-common/context/page";
import ReferendaTrackNotFoundLayout from "next-common/components/layout/referendaLayout/trackNotFound";
import TrackPanel from "next-common/components/referenda/trackPanel/ambassadorTrackPanel";

function TrackNotFound() {
  const { id } = usePageProps();
  return (
    <ReferendaTrackNotFoundLayout id={id}>
      <AmbassadorReferendaPostList items={[]} />
    </ReferendaTrackNotFoundLayout>
  );
}

export default function AmbassadorTrackPage({
  posts,
  ambassadorTracks,
  title,
  track,
  detailedTracks,
  trackReferendaSummary,
}) {
  if (isEmpty(detailedTracks) || !track) {
    return <TrackNotFound />;
  }

  const seoInfo = { title, desc: title };
  const items = (posts.items || []).map((item) =>
    normalizeAmbassadorReferendaListItem(item, detailedTracks),
  );

  return (
    <CollectivesProvider section="ambassador">
      <ListLayout
        seoInfo={seoInfo}
        title={getTrackTitle(track)}
        description={track.description}
        summary={
          <Gov2TrackSummary
            summary={trackReferendaSummary}
            period={track}
            titleExtra={`[${track.id}]`}
          />
        }
      >
        <TrackPanel
          className="mb-4"
          tracks={ambassadorTracks}
          trackDetails={detailedTracks}
        />
        <AmbassadorReferendaPostList
          trackDetails={detailedTracks}
          titleCount={posts.total}
          items={items}
          pagination={{
            page: posts.page,
            pageSize: posts.pageSize,
            total: posts.total,
          }}
        />
      </ListLayout>
    </CollectivesProvider>
  );
}

export const getServerSideProps = withCommonProps(
  async (context) => {
    const { page = 1, page_size: pageSize = 50, id } = context.query;
    const [tracksProps, { result: detailedTracks = [] }] = await Promise.all([
      fetchOpenGovTracksProps(),
      backendApi.fetch(ambassadorTracksApi),
    ]);
    const track =
      detailedTracks.find(
        (item) => item.id === parseInt(id) || item.name === id,
      ) || null;

    const [{ result: posts }, { result: trackReferendaSummary }] =
      await Promise.all([
        track
          ? backendApi.fetch(ambassadorTrackReferendaApi(track?.id), {
              page,
              pageSize,
              simple: true,
            })
          : {},
        track
          ? backendApi.fetch(ambassadorTrackReferendaSummaryApi(track?.id))
          : {},
      ]);

    return {
      props: {
        posts: posts ?? EmptyList,
        title: "Ambassador " + startCase(track?.name),
        trackReferendaSummary: trackReferendaSummary ?? {},
        detailedTracks,
        track,
        ...tracksProps,
      },
    };
  },
  // A track is addressed by its numeric id, or by its on-chain name.
  { validateParams: { id: isTrackId } },
);
