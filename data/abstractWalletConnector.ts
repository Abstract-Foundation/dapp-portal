import { transformEIP1193Provider, validChains } from "@abstract-foundation/agw-client";
import { toPrivyWalletConnector } from "@privy-io/cross-app-connect/rainbow-kit";
import { createConnector, type CreateConnectorFn } from "@wagmi/core";
import { http, type Chain, type EIP1193Provider, type Transport } from "viem";

// Mirrors `abstractWalletConnector` from `@abstract-foundation/agw-react/connectors`.
// That package pulls in React, Privy's React SDK and wagmi's React bindings as peers,
// so the connector is reimplemented here on top of the framework-agnostic packages.
const AGW_APP_ID = "cm04asygd041fmry9zmcyn5o5";
const AGW_ICON_URL = "https://abstract-assets.abs.xyz/icons/light.png";

export const ABSTRACT_WALLET_CONNECTOR_ID = "xyz.abs.privy";

// AGW only exists on Abstract networks, so the connector is only useful when one is configured.
export const isAbstractWalletSupported = (chains: readonly Chain[]) => chains.some((chain) => !!validChains[chain.id]);

// The installed wagmi version doesn't hand transports to connectors, so they are passed in directly.
export const abstractWalletConnector = (options: { transports?: Record<number, Transport> } = {}): CreateConnectorFn =>
  createConnector((params) => {
    // AGW only exists on Abstract, so put the first Abstract chain first so it is the default.
    const abstractChain = params.chains.find((chain) => !!validChains[chain.id]);
    const chains = (
      abstractChain ? [abstractChain, ...params.chains.filter((chain) => chain.id !== abstractChain.id)] : params.chains
    ) as readonly [Chain, ...Chain[]];
    const defaultChain = chains[0];

    const connector = toPrivyWalletConnector({
      id: AGW_APP_ID,
      name: "Abstract",
      iconUrl: AGW_ICON_URL,
    })({ ...params, chains } as never);

    const getProvider = async (parameters?: { chainId?: number }) => {
      const chainId = parameters?.chainId ?? defaultChain.id;
      if (!validChains[chainId]) {
        throw new Error("Abstract Global Wallet only supports Abstract networks");
      }
      const chain = params.chains.find((c) => c.id === chainId) ?? validChains[chainId];
      const provider = (await connector.getProvider({ chainId })) as EIP1193Provider;
      const transport = options.transports?.[chainId] ?? http(undefined, { batch: true });
      return transformEIP1193Provider({
        provider,
        chain,
        transport,
        isPrivyCrossApp: true,
      });
    };

    return {
      ...connector,
      id: ABSTRACT_WALLET_CONNECTOR_ID,
      name: "Abstract",
      icon: AGW_ICON_URL,
      // Upstream reports "injected"; Web3Modal only lists injected connectors when a browser
      // extension is installed and tags them "installed". A custom type lists AGW as its own wallet.
      type: "abstract",
      getProvider,
    } as unknown as ReturnType<CreateConnectorFn>;
  });
