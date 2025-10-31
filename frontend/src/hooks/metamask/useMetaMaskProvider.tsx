"use client";

import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";

type EIP1193Provider = any;

type MetaMaskContextState = {
  provider: EIP1193Provider | undefined;
  chainId: number | undefined;
  accounts: string[] | undefined;
  isConnected: boolean;
  error: Error | undefined;
  connect: () => void;
};

const MetaMaskContext = createContext<MetaMaskContextState | undefined>(undefined);

export function useMetaMask() {
  const context = useContext(MetaMaskContext);
  if (!context) throw new Error("useMetaMask must be used within MetaMaskProvider");
  return context;
}

export function MetaMaskProvider({ children }: { children: ReactNode }) {
  const [provider, setProvider] = useState<EIP1193Provider | undefined>(undefined);
  const [chainId, setChainId] = useState<number | undefined>(undefined);
  const [accounts, setAccounts] = useState<string[] | undefined>(undefined);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [error, setError] = useState<Error | undefined>(undefined);
  const providerRef = useRef<EIP1193Provider | undefined>(undefined);

  useEffect(() => {
    const anyWindow = globalThis as any;
    let eth = anyWindow?.ethereum;
    if (!eth) return;
    // 兼容多钱包：优先选择 MetaMask 提供的 provider
    if (Array.isArray(eth.providers) && eth.providers.length > 0) {
      const mm = eth.providers.find((p: any) => p?.isMetaMask);
      if (mm) eth = mm;
      else eth = eth.providers[0];
    }
    providerRef.current = eth;
    setProvider(eth);
  }, []);

  // 被动初始化：在检测到 provider 后，尝试读取链 ID 与已授权账户
  useEffect(() => {
    const eth = providerRef.current;
    if (!eth) return;
    (async () => {
      try {
        const hex = await eth.request({ method: "eth_chainId" });
        setChainId(parseInt(hex as string, 16));
        const accs = (await eth.request({ method: "eth_accounts" })) as string[];
        setAccounts(accs);
        setIsConnected(Array.isArray(accs) && accs.length > 0);
        setError(undefined);
      } catch (e: any) {
        setError(e);
      }
    })();
  }, [provider]);

  const connect = useCallback(async () => {
    try {
      const eth = providerRef.current;
      if (!eth) throw new Error("MetaMask provider not found");
      const accs = await eth.request({ method: "eth_requestAccounts" });
      setAccounts(accs as string[]);
      const hex = await eth.request({ method: "eth_chainId" });
      setChainId(parseInt(hex as string, 16));
      setIsConnected(true);
      setError(undefined);
    } catch (e: any) {
      setError(e);
      setIsConnected(false);
    }
  }, []);

  useEffect(() => {
    const eth = providerRef.current;
    if (!eth) return;

    const handleChainChanged = (hex: string) => setChainId(parseInt(hex, 16));
    const handleAccountsChanged = (accs: string[]) => {
      setAccounts(accs);
      setIsConnected(Array.isArray(accs) && accs.length > 0);
    };

    eth.on?.("chainChanged", handleChainChanged);
    eth.on?.("accountsChanged", handleAccountsChanged);

    return () => {
      eth.removeListener?.("chainChanged", handleChainChanged);
      eth.removeListener?.("accountsChanged", handleAccountsChanged);
    };
  }, [provider]);

  return (
    <MetaMaskContext.Provider value={{ provider, chainId, accounts, isConnected, error, connect }}>
      {children}
    </MetaMaskContext.Provider>
  );
}


