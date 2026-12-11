import { startCase } from "lodash-es";

export default function getReferendumBreadcrumbs(
  config,
  { referendumIndex, track },
) {
  const { itemLabel, listLabel, listPath, showTrackId, tracksPath } =
    config.breadcrumb;

  return [
    { content: listLabel, path: listPath },
    track
      ? {
          content: `${showTrackId ? `[${track.id}] ` : ""}${startCase(
            track.name,
          )}`,
          path: `${tracksPath}/${track.id}`,
        }
      : null,
    {
      content: `#${referendumIndex}`,
      itemLabel,
      hideItemLabelOnMobile: config.section !== "referenda",
    },
  ].filter(Boolean);
}
