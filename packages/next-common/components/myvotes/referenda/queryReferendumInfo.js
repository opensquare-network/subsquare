export default async function queryReferendumInfo(api, referendumIndex) {
  const info = await api.query.referenda.referendumInfoFor(referendumIndex);
  const referendumInfo = info.toJSON();
  if (referendumInfo === undefined)
    throw new Error("Missing referendum outcome");
  return {
    referendumIndex,
    referendumInfo,
  };
}
