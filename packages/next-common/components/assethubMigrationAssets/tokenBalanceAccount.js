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

// Pool reserves share this reader and rely on PAPI's finalized default.
export function getTokenAccount(papi, token, address, signal, at) {
  const { account, args } = getAccountQuery(papi, token, address);
  if (at) return account.getValue(...args, { at, signal });
  return signal
    ? account.getValue(...args, { signal })
    : account.getValue(...args);
}

export function watchTokenAccount(papi, token, address, at) {
  const { account, args } = getAccountQuery(papi, token, address);
  return at ? account.watchValue(...args, { at }) : account.watchValue(...args);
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
