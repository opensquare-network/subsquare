import { createContext } from "react";

// Shared comments can read the current votes without importing the request hooks.
export const ReferendaVotesContext = createContext(null);
