function validGroups(groups) {
  return (
    groups &&
    typeof groups === "object" &&
    !Array.isArray(groups) &&
    Object.values(groups).every(
      (group) =>
        group?.totalPayoutFiatValue != null &&
        Array.isArray(group.childBounties) &&
        group.childBounties.every(
          (item) =>
            item?.index != null &&
            item.blockHeight != null &&
            item.payoutFiatValue != null,
        ),
    )
  );
}

// A child can appear in several groups. Its curator fee and beneficiary
// payment can differ, even at the same index and creation height.
export function compactBountyStatistics(statistics) {
  if (
    !validGroups(statistics?.categories) ||
    !validGroups(statistics.curators) ||
    !validGroups(statistics.beneficiaries)
  ) {
    return null;
  }

  const payouts = [];
  const ids = new Map();
  function payoutId({ index, blockHeight, payoutFiatValue }) {
    const tuple = [index, blockHeight, payoutFiatValue];
    const key = JSON.stringify(tuple);
    if (!ids.has(key)) {
      ids.set(key, payouts.length);
      payouts.push(tuple);
    }
    return ids.get(key);
  }

  function groups(entries) {
    return Object.fromEntries(
      Object.entries(entries).map(([name, group]) => [
        name,
        {
          totalPayoutFiatValue: group.totalPayoutFiatValue,
          payoutIds: group.childBounties.map(payoutId),
        },
      ]),
    );
  }

  return {
    categories: groups(statistics.categories),
    curators: groups(statistics.curators),
    beneficiaries: groups(statistics.beneficiaries),
    payouts,
  };
}

// Relay and Asset Hub heights are not comparable. Page from the end of the
// statistics list without sorting by height or mutating the shared snapshot.
export function getBountyPayoutPage(statistics, payoutIds, page, pageSize) {
  const end = Math.max(0, payoutIds.length - (page - 1) * pageSize);
  return payoutIds
    .slice(Math.max(0, end - pageSize), end)
    .reverse()
    .map((id) => {
      const [index, blockHeight, payoutFiatValue] = statistics.payouts[id];
      return { index, blockHeight, payoutFiatValue };
    });
}
