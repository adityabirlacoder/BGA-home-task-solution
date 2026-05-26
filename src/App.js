import React, { useState } from 'react';
import './App.css';
import BlockchainViewer from './components/BlockchainViewer';
import TransactionForm from './components/TransactionForm';
import StatsPanel from './components/StatsPanel';
import Header from './components/Header';
import Wallet from './components/Wallet';
import useBlockchain from './hooks/useBlockchain';
import { mineBlock } from './api/blockchain.api';

function App() {
  const { chain, stats, loading, error, refresh } = useBlockchain();
  const [wallet, setWallet] = useState(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const refreshAll = async () => {
    await refresh();
    setRefreshNonce((value) => value + 1);
  };

  const handleMine = async () => {
    try {
      await mineBlock(wallet?.publicKey || 'miner1');
      await refreshAll();
    } catch (err) {
      console.error('Mining failed:', err.message);
    }
  };

  if (loading) return <div className="loading">Loading Blockchain...</div>;

  return (
    <div className="App">
      <Header />
      {error && <div className="error-banner">{error}</div>}
      <main className="main-content">
        <StatsPanel stats={stats} onMine={handleMine} />
        <Wallet wallet={wallet} onWalletChange={setWallet} refreshNonce={refreshNonce} />
        <TransactionForm wallet={wallet} onTransactionAdded={refreshAll} />
        <BlockchainViewer blockchain={chain} />
      </main>
    </div>
  );
}

export default App;
