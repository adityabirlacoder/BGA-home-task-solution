import React, { useEffect, useState } from 'react';
import { createWallet, fetchBalance } from '../api/blockchain.api';

/** Wallet UI that generates keys and keeps the private key local to React state. */
const Wallet = ({ wallet, onWalletChange, refreshNonce }) => {
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const refreshBalance = async (address) => {
    if (!address) return;
    const data = await fetchBalance(address);
    setBalance(data.balance || 0);
  };

  const handleCreateWallet = async () => {
    setLoading(true);
    setMessage('');
    try {
      const nextWallet = await createWallet();
      onWalletChange({ publicKey: nextWallet.publicKey, privateKey: nextWallet.privateKey });
      setBalance(0);
      setMessage('Wallet generated successfully. Keep the private key local.');
    } catch (err) {
      setMessage(err.message || 'Failed to create wallet');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshBalance(wallet?.publicKey).catch(() => setMessage('Unable to refresh wallet balance'));
  }, [wallet?.publicKey, refreshNonce]);

  return (
    <div className="wallet-section">
      <h2>Wallet</h2>
      <button type="button" onClick={handleCreateWallet} disabled={loading}>{loading ? 'Generating...' : 'Generate Wallet'}</button>
      {wallet?.publicKey && (
        <div className="wallet-details">
          <p><strong>Public Key / Address:</strong></p>
          <textarea readOnly value={wallet.publicKey} rows={4} />
          <p><strong>Confirmed Balance:</strong> {balance}</p>
          <p>Private key is held only in browser memory and is never sent back to the server.</p>
        </div>
      )}
      {message && <p className="message">{message}</p>}
    </div>
  );
};

export default Wallet;
