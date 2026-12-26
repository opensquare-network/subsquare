import { beforeEach, expect, it, vi } from "vitest";
import { sendEvmTx } from "./sendEvmTx";
import { sendHydraDXMultiFeeEvmTx } from "./sendHydraDXMultiFeeEvmTx";
import { maybeSendMimirTx } from "./sendMimirTx";

const sendTransaction = vi.fn(),
  send = vi.fn(),
  nonces = vi.fn(),
  estimateGas = vi.fn(),
  web3FromSource = vi.fn();
vi.mock("ethers", () => ({
  ethers: {
    BrowserProvider: class {
      getSigner() {
        return { sendTransaction };
      }
      call() {}
      estimateGas() {
        return estimateGas();
      }
      getFeeData() {
        return {};
      }
      send(...args) {
        return send(...args);
      }
    },
  },
  Contract: class {
    nonces() {
      return nonces();
    }
  },
  Signature: {},
}));
vi.mock("../metamask", () => ({
  getEthereum: async () => ({}),
  getConnector: () => ({}),
  isSameChainId: () => true,
  requestAccounts: async () => ["A"],
}));
vi.mock("../mixedChainUtil", () => ({ getEvmSignerAddress: (a) => a }));
vi.mock("../consts/settings", () => ({
  default: () => ({ ethereumNetwork: { chainId: "0x1" } }),
}));
vi.mock("../consts/chains", () => ({ default: {} }));
vi.mock("@mimirdev/apps-inject", () => ({}));
vi.mock("../extension/origin", () => ({ default: () => "subsquare" }));
vi.mock("@polkadot/extension-dapp", () => ({
  web3Enable: async () => {},
  web3FromSource: () => web3FromSource(),
}));

let controller, options;
beforeEach(() => {
  vi.resetAllMocks();
  controller = new AbortController();
  options = {
    api: {},
    data: new Uint8Array(),
    signerAddress: "A",
    tx: { signAndSend: vi.fn() },
    onStarted: () => controller.signal.throwIfAborted(),
    onError: vi.fn(),
  };
});
it("checks the submission after estimating EVM gas", async () => {
  estimateGas.mockImplementation(() => {
    controller.abort();
    return 10n;
  });
  await sendEvmTx(options);
  expect(estimateGas).toHaveBeenCalledOnce();
  expect(sendTransaction).not.toHaveBeenCalled();
  expect(options.onError).toHaveBeenCalledWith(controller.signal.reason);
});
it("checks the submission after reading the Hydration permit nonce", async () => {
  estimateGas.mockResolvedValue(10n);
  nonces.mockImplementation(() => {
    controller.abort();
    return 1n;
  });
  await sendHydraDXMultiFeeEvmTx(options);
  expect(nonces).toHaveBeenCalledOnce();
  expect(send).not.toHaveBeenCalled();
  expect(options.onError).toHaveBeenCalledWith(controller.signal.reason);
});
it("checks the submission after enabling Mimir", async () => {
  web3FromSource.mockImplementation(() => {
    controller.abort();
    return { name: "mimir" };
  });
  await expect(maybeSendMimirTx(options)).rejects.toMatchObject({
    name: "AbortError",
  });
  expect(options.tx.signAndSend).not.toHaveBeenCalled();
});
