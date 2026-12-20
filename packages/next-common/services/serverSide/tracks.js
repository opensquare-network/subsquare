import { backendApi } from "next-common/services/nextApi";
import {
  ambassadorTracksSummaryApi,
  fellowshipTracksSummaryApi,
  gov2TracksSummaryApi,
  overviewSummaryApi,
} from "next-common/services/url";
import getChainSettings from "next-common/utils/consts/settings";

export async function fetchOpenGovTracksProps({
  read = (url) => backendApi.fetch(url),
} = {}) {
  const {
    modules: {
      referenda: hasReferenda,
      fellowship: hasFellowship,
      ambassador: hasAmbassador,
    } = {},
  } = getChainSettings(process.env.CHAIN);
  const [summary, tracks, fellowshipTracks, ambassadorTracks] =
    await Promise.all([
      read(overviewSummaryApi),
      hasReferenda ? read(gov2TracksSummaryApi) : null,
      hasFellowship ? read(fellowshipTracksSummaryApi) : null,
      hasAmbassador ? read(ambassadorTracksSummaryApi) : null,
    ]);

  return {
    summary: summary?.result ?? {},
    tracks: tracks?.result ?? [],
    fellowshipTracks: fellowshipTracks?.result ?? [],
    ambassadorTracks: ambassadorTracks?.result ?? [],
  };
}
