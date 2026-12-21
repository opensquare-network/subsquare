import { readReserveBalance } from "../../liquidPools/utils";

function getAccountQuery(papi, token) {
  if (token.type === "native") {
    return papi.query.System.Account;
  }
  if (token.type === "asset") {
    return papi.query.Assets.Account;
  }
  return papi.query.ForeignAssets.Account;
}

function getAccountArguments(token, address) {
  if (token.type === "native") {
    return [address];
  }
  if (token.type === "asset") {
    return [token.assetId, address];
  }
  return [token.location, address];
}

export function getTokenAccount(papi, token, address, signal) {
  const options = signal ? [{ signal }] : [];
  return getAccountQuery(papi, token).getValue(
    ...getAccountArguments(token, address),
    ...options,
  );
}

export function watchTokenAccount(papi, token, address) {
  return getAccountQuery(papi, token).watchValue(
    ...getAccountArguments(token, address),
  );
}

export function normalizeTokenBalance(account, token) {
  return BigInt(readReserveBalance(account, token.type).toFixed(0));
}
