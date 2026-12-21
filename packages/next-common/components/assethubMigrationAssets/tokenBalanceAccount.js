function getAccountQuery({ query }, token, address) {
  if (token.type === "native") {
    return { account: query.System.Account, args: [address] };
  }
  if (token.type === "asset") {
    return { account: query.Assets.Account, args: [token.assetId, address] };
  }
  return {
    account: query.ForeignAssets.Account,
    args: [token.location, address],
  };
}

export function getTokenAccount(papi, token, address, signal) {
  const { account, args } = getAccountQuery(papi, token, address);
  return signal
    ? account.getValue(...args, { signal })
    : account.getValue(...args);
}

export function watchTokenAccount(papi, token, address) {
  const { account, args } = getAccountQuery(papi, token, address);
  return account.watchValue(...args);
}

export function normalizeTokenBalance(account, tokenType) {
  if (!account) return 0n;
  if (tokenType === "native") {
    const { free, frozen } = account.data;
    const available = BigInt(free) - BigInt(frozen);
    return available > 0n ? available : 0n;
  }
  return account.status?.type === "Liquid" ? BigInt(account.balance) : 0n;
}
