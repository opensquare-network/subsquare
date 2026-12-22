import { createProviderPool } from "./providerPool";

const getApiProvider = createProviderPool(() => import("@polkadot/api"));

export default getApiProvider;
