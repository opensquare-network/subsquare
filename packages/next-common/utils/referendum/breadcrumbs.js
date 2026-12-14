import { startCase } from "lodash-es";

export function getReferendumTrackPath(config, trackId) {
  return `${config.breadcrumb.tracksPath}/${trackId}`;
}

export default function getReferendumBreadcrumbs(
  config,
  post,
  { id, track = post?.onchainData?.trackInfo } = {},
) {
  const { itemLabel, listLabel, listPath, showTrackId } = config.breadcrumb;

  return [
    { content: listLabel, path: listPath },
    track
      ? {
          content: `${showTrackId ? `[${track.id}] ` : ""}${startCase(
            track.name,
          )}`,
          path: getReferendumTrackPath(config, track.id),
        }
      : null,
    {
      content: `#${post?.referendumIndex ?? id}`,
      itemLabel,
      hideItemLabelOnMobile: config.section !== "referenda",
    },
  ].filter(Boolean);
}
