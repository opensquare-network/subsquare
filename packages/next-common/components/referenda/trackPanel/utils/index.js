import findTrack from "next-common/utils/gov2/findTrack";
import { startCase } from "lodash-es";

export function isOnlyOthersCategory(data) {
  if (!data?.others?.length) {
    return false;
  }

  return Object.entries(data).every(
    ([category, items]) => category === "others" || items.length === 0,
  );
}

export function isOthersExceedMax(data, maxCount) {
  return (data?.others?.length ?? 0) > maxCount;
}

export function createTrackItems(tracks, pathPrefix, trackDetails) {
  return tracks.map(({ id, name, activeCount }) => ({
    id,
    name: startCase(name),
    activeCount,
    detail: findTrack(trackDetails, id),
    path: `${pathPrefix}/${id}`,
  }));
}

export function categorizeTracks(
  tracks,
  categoryMap,
  pathPrefix,
  trackDetails,
) {
  const result = Object.fromEntries(
    Object.keys(categoryMap).map((category) => [category, []]),
  );

  for (const item of createTrackItems(tracks, pathPrefix, trackDetails)) {
    const category = Object.keys(categoryMap).find((key) =>
      categoryMap[key].includes(item.name),
    );

    if (category) {
      result[category].push(item);
    } else if (result.others) {
      result.others.push(item);
    }
  }

  return Object.fromEntries(
    Object.entries(result).filter(([, items]) => items.length > 0),
  );
}

export function toTrackCategories(categorizedTracks) {
  return Object.entries(categorizedTracks).map(([category, items]) => ({
    category,
    items,
  }));
}
