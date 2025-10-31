"use client";

import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useAgreement } from "@/hooks/useAgreement";

export const AgreementApp = () => {
  const { storage } = useInMemoryStorage();
  const {
    provider,
    chainId,
    accounts,
    isConnected,
    connect,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
    initialMockChains,
    error,
  } = useMetaMaskEthersSigner();

  const agreement = useAgreement({
    storage,
    eip1193Provider: provider,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
    initialMockChains,
  });

  const buttonPrimary = "btn-primary";
  const buttonSecondary = "btn-secondary";

  if (!isConnected) {
    if (!provider) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="card max-w-lg w-full text-center space-y-6">
            <div className="text-6xl mb-2">☁️</div>
            <h1 className="title">Cloud Friends Need MetaMask!</h1>
            <p className="subtitle">✨ Please install MetaMask to play with the clouds ✨</p>
            <div className="flex gap-2 justify-center pt-2">
              <a className={buttonPrimary} href="https://metamask.io/download/" target="_blank" rel="noreferrer">
                📥 Install MetaMask
              </a>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="card max-w-lg w-full text-center space-y-6">
          <div className="text-6xl mb-2">☁️✨</div>
          <h1 className="title">Hello Cloud Friend! 👋</h1>
          <p className="subtitle">Connect your wallet to start having fun! 🎈</p>
          <button type="button" className={buttonPrimary} disabled={false} onClick={connect}>
            <span className="text-lg">🔗 Connect MetaMask</span>
          </button>
          {error && (
            <p className="text-sm text-red-500 font-semibold" aria-live="polite">
              ⚠️ {String(error.message || error)}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6 relative z-10">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row items-center md:items-start justify-between gap-4">
          <div className="text-center md:text-left">
            <div className="flex items-center gap-3 mb-2">
              <span className="text-5xl">☁️</span>
              <h1 className="title">Cloud Friends ✨</h1>
            </div>
            <p className="subtitle">Cute clouds help you sign secret agreements! 🤫</p>
          </div>
          <div className="card py-3 px-6 text-sm">
            <span className="text-blue-800 font-bold flex items-center gap-2">
              ✅ Connected
            </span>
          </div>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="card">
            <h2 className="font-bold text-xl mb-4 text-blue-900 flex items-center gap-2">
              🌐 Cloud Network
            </h2>
            <div className="space-y-2 text-sm font-medium text-blue-800">
              <p className="flex items-center gap-2">
                <span>🔗</span> Chain ID: <span className="font-bold">{chainId}</span>
              </p>
              <p className="flex items-center gap-2">
                <span>👤</span> Signer: <span className="font-mono text-xs">{ethersSigner ? ethersSigner.address.slice(0, 10) + "..." : "No signer"}</span>
              </p>
              <p className="flex items-center gap-2">
                <span>📄</span> Contract: <span className="font-mono text-xs">{agreement.contractAddress ? "Ready!" : "Not ready yet"}</span>
              </p>
            </div>
          </div>

          <div className="card">
            <h2 className="font-bold text-xl mb-4 text-blue-900 flex items-center gap-2">
              🎨 Example Magic
            </h2>
            <div className="text-xs font-mono text-blue-700 bg-blue-50/50 p-3 rounded-xl">
              <p>Agreement Id: 0xa3f1c9b2d4...</p>
              <p>Friend: 0x3C44CdDdB6a...</p>
              <p>Hash: 0xd1e2f3a4b5c6...</p>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card">
            <h3 className="font-bold text-xl mb-4 text-blue-900 flex items-center gap-2">
              ✏️ Create New Agreement
            </h3>
            <div className="space-y-4">
              <input 
                className="input" 
                placeholder="🌙 Agreement ID (0x...)" 
                value={agreement.inputs.id} 
                onChange={(e)=>agreement.setInputs({id:e.target.value})} 
              />
              <input 
                className="input" 
                placeholder="👥 Friend Address (0x...)" 
                value={agreement.inputs.partyB} 
                onChange={(e)=>agreement.setInputs({partyB:e.target.value})} 
              />
              <input 
                className="input" 
                placeholder="🔐 Content Hash (0x...)" 
                value={agreement.inputs.contentHash} 
                onChange={(e)=>agreement.setInputs({contentHash:e.target.value})} 
              />
              <button 
                className={buttonPrimary} 
                disabled={!agreement.canCreate} 
                onClick={agreement.createAgreement}
              >
                ✨ Create Magic Agreement
              </button>
            </div>
          </div>

          <div className="card">
            <h3 className="font-bold text-xl mb-4 text-blue-900 flex items-center gap-2">
              ✍️ Sign Agreement
            </h3>
            <div className="space-y-4">
              <input 
                className="input" 
                placeholder="🌙 Agreement ID (0x...)" 
                value={agreement.inputs.id} 
                onChange={(e)=>agreement.setInputs({id:e.target.value})} 
              />
              <button 
                className={buttonPrimary} 
                disabled={!agreement.canSign} 
                onClick={agreement.signAgreement}
              >
                💝 I Agree & Sign!
              </button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card">
            <h3 className="font-bold text-xl mb-4 text-blue-900 flex items-center gap-2">
              🔒 Secret Counter
            </h3>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input 
                  className="input md:col-span-2" 
                  placeholder="🌙 Agreement ID" 
                  value={agreement.inputs.id} 
                  onChange={(e)=>agreement.setInputs({id:e.target.value})} 
                />
                <input 
                  className="input" 
                  placeholder="➕ Number" 
                  value={agreement.inputs.addValue} 
                  onChange={(e)=>agreement.setInputs({addValue:e.target.value})} 
                />
              </div>
              <div className="flex flex-wrap gap-3">
                <button className={buttonSecondary} disabled={!agreement.canAdd} onClick={agreement.addToSecret}>
                  ➕ Add
                </button>
                <button className={buttonSecondary} disabled={!agreement.canRefresh} onClick={agreement.refreshHandle}>
                  🔄 Refresh
                </button>
                <button className={buttonSecondary} disabled={!agreement.canDecrypt} onClick={agreement.decryptHandle}>
                  🔓 Decrypt
                </button>
              </div>
              <div className="text-sm space-y-2 p-3 bg-blue-50/50 rounded-xl">
                <p className="font-semibold text-blue-800">
                  Handle: <span className="font-mono text-xs">{agreement.handle ? agreement.handle.slice(0, 20) + "..." : "None"}</span>
                </p>
                <p className="font-semibold text-blue-800">
                  Secret: <span className="font-bold text-lg">{agreement.isDecrypted ? String(agreement.clear) : "🔒 Locked"}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="font-bold text-xl mb-4 text-blue-900 flex items-center gap-2">
              🔍 Look Up Agreement
            </h3>
            <div className="space-y-4">
              <input 
                className="input" 
                placeholder="🌙 Agreement ID (0x...)" 
                value={agreement.inputs.id} 
                onChange={(e)=>agreement.setInputs({id:e.target.value})} 
              />
              <button 
                className={buttonPrimary} 
                disabled={!agreement.canQuery} 
                onClick={agreement.queryAgreement}
              >
                🔎 Find It!
              </button>
              {agreement.lastQuery && (
                <div className="mt-4 p-3 bg-blue-50/50 rounded-xl text-xs font-mono text-blue-700">
                  <pre className="whitespace-pre-wrap">
                    {JSON.stringify(agreement.lastQuery, (key, value) => typeof value === "bigint" ? value.toString() : value, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </section>

        {agreement.message && (
          <section className="card">
            <p className="text-blue-900 font-semibold flex items-center gap-2">
              💬 {agreement.message}
            </p>
          </section>
        )}
      </div>
    </div>
  );
};


