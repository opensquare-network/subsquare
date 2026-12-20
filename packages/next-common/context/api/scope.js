import { createContext } from "react";

// Keep the target available while the selected endpoint is connecting or down.
export const RpcChainContext = createContext(null);
export const ApiContext = createContext(null);
