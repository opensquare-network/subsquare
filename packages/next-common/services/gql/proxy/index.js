import { ApolloClient, InMemoryCache } from "@apollo/client";
import { CHAIN } from "next-common/utils/constants";
import getChainSettings from "next-common/utils/consts/settings";
import { hasProxiesGraphQL } from "next-common/utils/env/proxy";
import { GET_ALL_PROXIES, GET_PROXIES } from "./consts";

function createProxiesClient() {
  if (!hasProxiesGraphQL()) {
    throw new Error("Proxies client is not supported");
  }

  const { subsquareGraphql } = getChainSettings(CHAIN);
  return new ApolloClient({
    ssrMode: true,
    uri: `https://${subsquareGraphql.domain}.subsquare.io/graphql`,
    cache: new InMemoryCache(),
  });
}

async function readProxies(query, variables) {
  const client = createProxiesClient();

  try {
    const { data } = await client.query({
      query,
      fetchPolicy: "no-cache",
      variables,
    });

    return data?.proxies;
  } catch {
    return null;
  }
}

export function queryAllProxies() {
  return readProxies(GET_ALL_PROXIES);
}

export function queryProxies({ delegator, delegatee }) {
  const variables = {};
  if (delegator != null) variables.delegator = delegator;
  if (delegatee != null) variables.delegatee = delegatee;
  return readProxies(GET_PROXIES, variables);
}
