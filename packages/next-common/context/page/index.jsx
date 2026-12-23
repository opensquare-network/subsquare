import React, { createContext, useContext } from "react";

const PageContext = createContext({});

export default function PageProvider({ pageProperties = {}, children }) {
  return (
    <PageContext.Provider value={pageProperties}>
      {children}
    </PageContext.Provider>
  );
}

export function usePageProperties() {
  return useContext(PageContext);
}

/**
 * @description props from `getServerSideProps`
 */
export function usePageProps() {
  const { props } = usePageProperties();
  return props || {};
}

/**
 * @returns {string}
 */
export function useUserAgent() {
  const { userAgent } = usePageProperties();
  return userAgent ?? "";
}

export function useIsMacOS() {
  const userAgent = useUserAgent();
  return userAgent.includes("Mac OS");
}
