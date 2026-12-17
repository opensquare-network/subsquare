import { backendApi } from "next-common/services/nextApi";
import {
  ambassadorTracksSummaryApi,
  fellowshipTracksSummaryApi,
  gov2TracksSummaryApi,
  overviewSummaryApi,
} from "next-common/services/url";
import getChainSettings from "next-common/utils/consts/settings";

export async function fetchOpenGovTracksProps() {
  const {
    modules: {
      referenda: hasReferenda,
      fellowship: hasFellowship,
      ambassador: hasAmbassador,
    } = {},
  } = getChainSettings(process.env.CHAIN);
  const [summary, tracks, fellowshipTracks, ambassadorTracks] =
    await Promise.all([
      backendApi.fetch(overviewSummaryApi),
      hasReferenda ? backendApi.fetch(gov2TracksSummaryApi) : null,
      hasFellowship ? backendApi.fetch(fellowshipTracksSummaryApi) : null,
      hasAmbassador ? backendApi.fetch(ambassadorTracksSummaryApi) : null,
    ]);

  return {
    summary: summary?.result ?? {},
    tracks: tracks?.result ?? [],
    fellowshipTracks: fellowshipTracks?.result ?? [],
    ambassadorTracks: ambassadorTracks?.result ?? [],
  };
}
