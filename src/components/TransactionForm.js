import React, { useState } from 'react';
import './TransactionForm.css';
import { addTransaction } from '../api/blockchain.api';
import { signTransaction } from '../utils/crypto';

/** Transaction form that signs the payload before submitting it to the API. */
const TransactionForm = ({ wallet, onTransactionAdded }) => {
  const [formData, setFormData] = useState({ toAddress: '', amount: '' });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!wallet?.publicKey || !wallet?.privateKey) {
      setMessage('Generate a wallet before creating a transaction.');
      return;
    }
    setLoading(true);
    setMessage('');
    try {
      const timestamp = Date.now();
      const signature = await signTransaction(wallet.privateKey, wallet.publicKey, formData.toAddress, formData.amount, timestamp);
      await addTransaction(wallet.publicKey, formData.toAddress, formData.amount, timestamp, signature);
      setMessage('Signed transaction added successfully. Mine a block to confirm it.');
      setFormData({ toAddress: '', amount: '' });
      onTransactionAdded();
    } catch (err) {
      setMessage(err.message || 'Failed to add transaction');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="transaction-form">
      <h2>Create Signed Transaction</h2>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="fromAddress">From Address</label>
          <textarea id="fromAddress" name="fromAddress" value={wallet?.publicKey || ''} readOnly placeholder="Generate a wallet first" rows={4} />
        </div>
        <div className="form-group">
          <label htmlFor="toAddress">To Address</label>
          <textarea id="toAddress" name="toAddress" value={formData.toAddress} onChange={handleChange} placeholder="Recipient public key" required rows={4} />
        </div>
        <div className="form-group">
          <label htmlFor="amount">Amount</label>
          <input id="amount" name="amount" type="number" min="0.000001" step="any" value={formData.amount} onChange={handleChange} required />
        </div>
        {message && <div className="message">{message}</div>}
        <button type="submit" disabled={loading || !wallet?.publicKey}>{loading ? 'Signing...' : 'Sign & Add Transaction'}</button>
      </form>
    </div>
  );
};

export default TransactionForm;
