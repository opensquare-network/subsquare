export function getWalletConnectProjectId() {
  return process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim();
}

export function isWalletConnectEnabled(settings) {
  return Boolean(
    settings?.supportWalletconnect &&
      settings.wallets?.walletconnect !== false &&
      getWalletConnectProjectId(),
  );
}
