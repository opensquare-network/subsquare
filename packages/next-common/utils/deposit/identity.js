export function getIdentityDepositData(
  address,
  mainIdentityName,
  identityDeposit,
  subsDeposit,
  subs,
) {
  const subsCount = subs?.length || 0;

  let totalDeposit = 0n;
  let depositsCount = 0;

  const bnIdentityDeposit = BigInt(identityDeposit || 0);
  const bnSubsDeposit = BigInt(subsDeposit || 0);

  if (bnIdentityDeposit) {
    totalDeposit += bnIdentityDeposit;
    depositsCount += 1;
  }

  if (bnSubsDeposit) {
    totalDeposit += bnSubsDeposit;
    depositsCount += subsCount;
  }

  return {
    address,
    mainIdentityName,
    identityDeposit,
    totalDeposit: totalDeposit.toString(),
    depositsCount,
    subs,
    averageSubDeposit: subsCount
      ? (bnSubsDeposit / BigInt(subsCount)).toString()
      : "0",
  };
}
