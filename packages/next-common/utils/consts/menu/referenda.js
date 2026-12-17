import { sumBy, capitalize, startCase } from "lodash-es";
import { MenuReferenda } from "@osn/icons/subsquare";

export const name = "REFERENDA";

export const Names = {
  referenda: "REFERENDA",
  all: "All",
};

export function getReferendaMenu(
  tracks = [],
  currentTrackId,
  hotMenu = false,
  activeCount,
) {
  const totalActiveCount =
    activeCount ?? sumBy(tracks, (t) => t.activeCount || 0);

  const menu = {
    name: capitalize(Names.referenda),
    activeCount: totalActiveCount,
    isHot: hotMenu,
    icon: <MenuReferenda />,
    pathname: "/referenda",
    hideItemsOnMenu: true,
    items: [
      {
        value: "all",
        name: Names.all,
        pathname: "/referenda",
        activeCount: totalActiveCount,

        extraMatchNavMenuActivePathnames: [
          "/referenda/statistics",
          "/referenda/whales",
          "/referenda/whales/history",
          "/referenda/dv",
          "/referenda/dv/[id]",
        ],
        excludeToSumActives: true,
      },
    ],
  };

  const resolveTrackItem = (track) => {
    return {
      value: track.id,
      name: startCase(track.name),
      pathname: `/referenda/tracks/${track.id}`,
      activeCount: track.activeCount,
      icon: `[${track.id}]`,
      extraMatchNavMenuActivePathnames: [
        `/referenda/tracks/${track.id}/statistics`,
        track.id === currentTrackId && "/referenda/[id]",
      ].filter(Boolean),
    };
  };

  for (let idx = 0; idx < tracks.length; idx++) {
    const track = tracks[idx];
    menu.items.push(resolveTrackItem(track));
  }

  return menu;
}
