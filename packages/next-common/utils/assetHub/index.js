import { getChainApi } from "../getChainApi";
import getChainSettings from "../consts/settings";
import { CHAIN } from "next-common/utils/constants";
import { getAssetHubChain } from "next-common/utils/chain";
import { getPapi } from "next-common/services/chain/papi";
import { getXcmPaymentApiRuntime } from "next-common/services/chain/apis/options";

let api = null;
let papiConnection = null;

function getAssetHubEndpoints() {
  const chain = getAssetHubChain(CHAIN);
  const { endpoints } = getChainSettings(chain);
  const assetHubEndpoints = endpoints?.map((item) => item.url);

  if (!assetHubEndpoints) {
    throw new Error("AssetHub endpoints not found");
  }

  return assetHubEndpoints;
}

export async function getAssetHubApi() {
  if (api) {
    return api;
  }

  const assetHubEndpoints = getAssetHubEndpoints();

  // Merge the XcmPaymentApi runtime definitions so runtime calls like
  // query_delivery_fees stay decorated even if the cached metadata is stale.
  api = getChainApi(assetHubEndpoints, getXcmPaymentApiRuntime());
  return api;
}

function getAssetHubPapiConnection() {
  // Cache the synchronous result before either async getter yields.
  papiConnection ??= getPapi(getAssetHubEndpoints());
  return papiConnection;
}

export async function getAssetHubPapi() {
  return getAssetHubPapiConnection().api;
}

export async function getAssetHubPapiClient() {
  return getAssetHubPapiConnection().client;
}
