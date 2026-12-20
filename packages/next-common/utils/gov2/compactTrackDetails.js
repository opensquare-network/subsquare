// Fields read from tracksDetail through useTrackDetail, track popups,
// track tooltips and track selectors in SSR pages.
const TRACK_DETAIL_FIELDS = [
  "id",
  "name",
  "description",
  "origins",
  "origin",
  "activeCount",
  "maxDeciding",
  "preparePeriod",
  "decisionPeriod",
  "confirmPeriod",
  "minEnactmentPeriod",
  "decisionDeposit",
];

export default function compactTrackDetails(tracks) {
  if (!Array.isArray(tracks)) {
    return tracks ?? null;
  }

  return tracks.map((track) => {
    if (!track || typeof track !== "object") {
      return track;
    }

    const compact = {};
    for (const field of TRACK_DETAIL_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(track, field)) {
        compact[field] = track[field];
      }
    }
    return compact;
  });
}
