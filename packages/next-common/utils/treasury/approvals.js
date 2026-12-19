export function hasTreasuryApprovals(settings) {
  return settings?.modules?.treasury?.approvals !== false;
}

export function calculateToBeAwarded(approvals, proposals) {
  const approvedIds = new Set(approvals);
  let total = 0n;
  for (const { id, amount } of proposals) {
    if (approvedIds.has(id)) total += amount;
  }
  return total;
}
