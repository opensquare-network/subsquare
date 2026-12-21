export default function groupDelegationRows(rows, accountKey) {
  const accounts = new Map();
  for (const row of rows) {
    const account = row[accountKey];
    if (!accounts.has(account)) {
      accounts.set(account, { account, tracks: new Map() });
    }
    accounts.get(account).tracks.set(row.trackId, row);
  }
  return Array.from(accounts.values());
}
