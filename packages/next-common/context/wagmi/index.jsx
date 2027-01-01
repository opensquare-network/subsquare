import hydradxSettings from "next-common/utils/consts/settings/hydradx";
import shibuyaSettings from "next-common/utils/consts/settings/shibuya";
import astarSettings from "next-common/utils/consts/settings/astar";
import laosSettings from "next-common/utils/consts/settings/laos";
import { compatWagmiChainConfig } from "next-common/utils/evm/wagmi";
import { WagmiProvider as Provider } from "wagmi";
import { http, createConfig } from "wagmi";
import { mainnet, base, darwinia } from "wagmi/chains";
import { coinbaseWallet, injected } from "wagmi/connectors";
import walletConnectEvm from "./walletConnectEvm";
import shouldEnableEvmWallets from "next-common/utils/shouldEnableEvmWallets";
import getChainSettings from "next-common/utils/consts/settings";
import { isWalletConnectEnabled } from "next-common/utils/walletConnect";

const hydradx = compatWagmiChainConfig(hydradxSettings.ethereumNetwork);
const shibuya = compatWagmiChainConfig(shibuyaSettings.ethereumNetwork);
const astar = compatWagmiChainConfig(astarSettings.ethereumNetwork);
const laos = compatWagmiChainConfig(laosSettings.ethereumNetwork);

// Wagmi runs connector setup at startup, even if the EVM tab is hidden.
const enableWalletConnect =
  shouldEnableEvmWallets() &&
  isWalletConnectEnabled(getChainSettings(process.env.NEXT_PUBLIC_CHAIN));

export const wagmiConfig = createConfig({
  chains: [mainnet, base, darwinia, hydradx, shibuya, astar, laos],
  ssr: true,
  connectors: [
    injected(),
    ...(enableWalletConnect ? [walletConnectEvm] : []),
    coinbaseWallet({
      appName: "subsquare",
      preference: {
        telemetry: false,
      },
    }),
  ],
  transports: {
    [mainnet.id]: http(),
    [base.id]: http(),
    [darwinia.id]: http(),
    [hydradx.id]: http(),
    [shibuya.id]: http(),
    [astar.id]: http(),
    [laos.id]: http(),
  },
});

export default function WagmiProvider({ children }) {
  return <Provider config={wagmiConfig}>{children}</Provider>;
}
