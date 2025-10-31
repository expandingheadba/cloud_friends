"use client";

import { ethers } from "ethers";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFhevm } from "@/hooks/useFhevm";
import type { DecryptedResults } from "@/fhevm/fhevmTypes";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { AgreementABI } from "@/abi/AgreementABI";
import { AgreementAddresses } from "@/abi/AgreementAddresses";

type AgreementInfo = {
  address?: `0x${string}`;
  abi: ethers.InterfaceAbi;
  chainId?: number;
  chainName?: string;
};

function getAgreementByChainId(chainId: number | undefined): AgreementInfo {
  if (!chainId) return { abi: AgreementABI.abi } as AgreementInfo;
  const entry = AgreementAddresses[chainId.toString() as keyof typeof AgreementAddresses] as any;
  if (!entry || entry.address === ethers.ZeroAddress) {
    return { abi: AgreementABI.abi, chainId } as AgreementInfo;
  }
  return { address: entry.address, chainId: entry.chainId, chainName: entry.chainName, abi: AgreementABI.abi } as AgreementInfo;
}

export const useAgreement = (parameters: {
  storage: GenericStringStorage;
  eip1193Provider: ethers.Eip1193Provider | undefined;
  chainId: number | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
  sameChain: React.MutableRefObject<(chainId: number | undefined) => boolean>;
  sameSigner: React.MutableRefObject<
    (ethersSigner: ethers.JsonRpcSigner | undefined) => boolean
  >;
  initialMockChains?: Readonly<Record<number, string>>;
}) => {
  const {
    storage,
    eip1193Provider,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
    initialMockChains,
  } = parameters;

  const { instance, status: fhevmStatus, error: fhevmError } = useFhevm({
    provider: eip1193Provider,
    chainId,
    enabled: true,
    initialMockChains: initialMockChains as Record<number, string> | undefined,
  });

  const [message, setMessage] = useState<string>("");
  const [inputs, setInputsState] = useState<{ id: string; partyB: string; contentHash: string; addValue: string }>({
    id: "",
    partyB: "",
    contentHash: "",
    addValue: "1",
  });
  const setInputs = useCallback((p: Partial<typeof inputs>) => setInputsState((prev)=>({ ...prev, ...p })), []);

  const agRef = useRef<AgreementInfo | undefined>(undefined);
  const [handle, setHandle] = useState<string | undefined>(undefined);
  const [clear, setClear] = useState<bigint | undefined>(undefined);
  const clearRef = useRef<{ handle: string; clear: bigint } | undefined>(undefined);
  const [lastQuery, setLastQuery] = useState<any>(undefined);

  const agreement = useMemo(() => {
    const c = getAgreementByChainId(chainId);
    agRef.current = c;
    if (chainId === undefined) {
      setMessage("");
    } else if (!c.address) {
      setMessage(`AgreementSignFHE deployment not found for chainId=${chainId}.`);
    } else {
      setMessage("");
    }
    return c;
  }, [chainId]);

  const canRefresh = useMemo(() => {
    const idOk = typeof inputs.id === "string" && /^0x[0-9a-fA-F]{64}$/.test(inputs.id);
    return Boolean(agreement.address && ethersReadonlyProvider && idOk);
  }, [agreement.address, ethersReadonlyProvider, inputs.id]);
  const canDecrypt = useMemo(() => agreement.address && instance && ethersSigner && handle && handle !== ethers.ZeroHash && handle !== clearRef.current?.handle, [agreement.address, instance, ethersSigner, handle]);
  const canAdd = useMemo(() => {
    const idOk = typeof inputs.id === "string" && /^0x[0-9a-fA-F]{64}$/.test(inputs.id);
    const addOk = Number.isInteger(Number(inputs.addValue)) && Number(inputs.addValue) >= 0;
    return Boolean(agreement.address && instance && ethersSigner && idOk && addOk);
  }, [agreement.address, instance, ethersSigner, inputs]);
  const canCreate = useMemo(() => {
    const idOk = typeof inputs.id === "string" && /^0x[0-9a-fA-F]{64}$/.test(inputs.id);
    const hashOk = typeof inputs.contentHash === "string" && /^0x[0-9a-fA-F]{64}$/.test(inputs.contentHash);
    const partyBOk = typeof inputs.partyB === "string" && ethers.isAddress(inputs.partyB);
    return Boolean(agreement.address && ethersSigner && idOk && hashOk && partyBOk);
  }, [agreement.address, ethersSigner, inputs]);
  const canSign = useMemo(() => {
    const idOk = typeof inputs.id === "string" && /^0x[0-9a-fA-F]{64}$/.test(inputs.id);
    return Boolean(agreement.address && ethersSigner && idOk);
  }, [agreement.address, ethersSigner, inputs]);
  const canQuery = useMemo(() => agreement.address && ethersReadonlyProvider && inputs.id, [agreement.address, ethersReadonlyProvider, inputs]);
  const isDecrypted = useMemo(() => handle && handle === clearRef.current?.handle, [handle, clearRef.current]);

  const refreshHandle = useCallback(async () => {
    if (!agreement.address || !ethersReadonlyProvider || !inputs.id) {
      setHandle(undefined);
      return;
    }
    const idOk = /^0x[0-9a-fA-F]{64}$/.test(inputs.id);
    if (!idOk) {
      setHandle(undefined);
      return;
    }
    try {
      const contract = new ethers.Contract(agreement.address, agreement.abi, ethersReadonlyProvider);
      const h = await contract.getSecretCounter(inputs.id as any);
      setHandle(h);
    } catch (e: any) {
      // If agreement is not created, contract may throw not found; ignore and clear handle to avoid noisy logs
      setHandle(undefined);
    }
  }, [agreement.address, ethersReadonlyProvider, inputs.id]);

  const decryptHandle = useCallback(async () => {
    if (!agreement.address || !instance || !ethersSigner || !handle) return;
    if (handle === ethers.ZeroHash) {
      setClear(0n); clearRef.current = { handle, clear: 0n }; return;
    }
    const sig = await FhevmDecryptionSignature.loadOrSign(
      instance,
      [agreement.address as `0x${string}`],
      ethersSigner,
      storage
    );
    if (!sig) { setMessage("Failed to build decryption signature"); return; }
    const res: DecryptedResults = await instance.userDecrypt(
      [{ handle, contractAddress: agreement.address }],
      sig.privateKey,
      sig.publicKey,
      sig.signature,
      sig.contractAddresses,
      sig.userAddress,
      sig.startTimestamp,
      sig.durationDays
    );
    const v = (res as any)[handle];
    if (typeof v === "bigint") {
      setClear(v);
      clearRef.current = { handle, clear: v } as any;
    } else if (typeof v === "string") {
      try {
        const b = BigInt(v);
        setClear(b);
        clearRef.current = { handle, clear: b } as any;
      } catch (e) {
        setMessage("Decryption result cannot be converted to bigint");
      }
    } else {
      setMessage("Unknown decryption result type");
    }
  }, [agreement.address, instance, ethersSigner, handle, storage]);

  const addToSecret = useCallback(async () => {
    if (!agreement.address || !instance || !ethersSigner || !inputs.id) return;
    const contract = new ethers.Contract(agreement.address, agreement.abi, ethersSigner);
    const valueAbs = Math.max(0, Number(inputs.addValue) | 0);
    const input = instance.createEncryptedInput(agreement.address, ethersSigner.address);
    input.add32(valueAbs);
    const enc = await input.encrypt();
    let gasLimit: bigint | undefined;
    try {
      const estimated: bigint = await (contract.estimateGas as any)["addToSecretCounter"](
        inputs.id as any,
        enc.handles[0] as any,
        enc.inputProof as any
      );
      gasLimit = estimated + (estimated * 20n) / 100n; // +20%
    } catch {
      gasLimit = 1500000n; // 回退: FHE 操作较重，给出保守上限
    }
    try {
      const tx = await contract.addToSecretCounter(
        inputs.id as any,
        enc.handles[0] as any,
        enc.inputProof as any,
        { gasLimit }
      );
      await tx.wait();
      await refreshHandle();
      setMessage("addToSecret succeeded");
    } catch (e: any) {
      setMessage(e?.shortMessage || e?.message || "addToSecret failed");
    }
  }, [agreement.address, instance, ethersSigner, inputs.id, inputs.addValue, refreshHandle]);

  const createAgreement = useCallback(async () => {
    if (!agreement.address || !ethersSigner) return;
    const contract = new ethers.Contract(agreement.address, agreement.abi, ethersSigner);
    let gasLimit: bigint | undefined;
    try {
      const estimated: bigint = await (contract.estimateGas as any)["createAgreement"](
        inputs.id as any,
        inputs.partyB as any,
        inputs.contentHash as any
      );
      gasLimit = estimated + (estimated * 20n) / 100n; // +20%
    } catch {
      gasLimit = 300000n; // 回退
    }
    try {
      const tx = await contract.createAgreement(
        inputs.id as any,
        inputs.partyB as any,
        inputs.contentHash as any,
        { gasLimit }
      );
      await tx.wait();
      setMessage("Created successfully");
    } catch (e: any) {
      setMessage(e?.shortMessage || e?.message || "Create failed");
    }
  }, [agreement.address, ethersSigner, inputs]);

  const signAgreement = useCallback(async () => {
    if (!agreement.address || !ethersSigner) return;
    const contract = new ethers.Contract(agreement.address, agreement.abi, ethersSigner);
    let gasLimit: bigint | undefined;
    try {
      const estimated: bigint = await (contract.estimateGas as any)["signAgreement"](
        inputs.id as any
      );
      gasLimit = estimated + (estimated * 20n) / 100n; // +20%
    } catch {
      gasLimit = 200000n; // 回退
    }
    try {
      const tx = await contract.signAgreement(inputs.id as any, { gasLimit });
      await tx.wait();
      setMessage("Signed successfully");
    } catch (e: any) {
      setMessage(e?.shortMessage || e?.message || "Sign failed");
    }
  }, [agreement.address, ethersSigner, inputs]);

  const queryAgreement = useCallback(async () => {
    if (!agreement.address || !ethersReadonlyProvider) return;
    const idOk = typeof inputs.id === "string" && /^0x[0-9a-fA-F]{64}$/.test(inputs.id);
    if (!idOk) { setMessage("Invalid AgreementId format"); return; }
    try {
      const contract = new ethers.Contract(agreement.address, agreement.abi, ethersReadonlyProvider);
      const ag = await contract.getAgreement(inputs.id as any);
      setLastQuery({ partyA: ag[0], partyB: ag[1], contentHash: ag[2], aSigned: ag[3], bSigned: ag[4], createdAt: ag[5], signedAtA: ag[6], signedAtB: ag[7] });
      setMessage("");
    } catch (e: any) {
      setLastQuery(undefined);
      setMessage(e?.shortMessage || e?.message || "Query failed");
    }
  }, [agreement.address, ethersReadonlyProvider, inputs]);

  useEffect(() => { refreshHandle(); }, [refreshHandle]);

  return {
    contractAddress: agreement.address as `0x${string}` | undefined,
    inputs,
    setInputs,
    canCreate,
    canSign,
    canQuery,
    canAdd,
    canRefresh,
    canDecrypt,
    createAgreement,
    signAgreement,
    queryAgreement,
    addToSecret,
    refreshHandle,
    decryptHandle,
    message,
    handle,
    clear,
    isDecrypted,
    lastQuery
  };
};


