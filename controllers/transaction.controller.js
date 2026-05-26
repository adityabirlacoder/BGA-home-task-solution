const { blockchain, Transaction } = require('../models');
const { sendSuccess, sendCreated, sendError } = require('../utils/response');

/** Basic wallet-string validation for base64-encoded JWK public keys. */
const isWalletAddress = (value) => typeof value === 'string' && value.length > 80 && /^[A-Za-z0-9+/=]+$/.test(value);

/** Adds a verified signed transaction to the pending pool. */
const addTransaction = (req, res, next) => {
  try {
    const { fromAddress, toAddress, amount, timestamp, signature } = req.body;
    if (!isWalletAddress(fromAddress) || !isWalletAddress(toAddress)) {
      return sendError(res, 'Invalid wallet address format', 400);
    }
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      return sendError(res, 'Amount must be a positive number', 400);
    }
    if (!Number.isFinite(Number(timestamp))) {
      return sendError(res, 'Transaction timestamp is required', 400);
    }
    if (!signature || typeof signature !== 'string') {
      return sendError(res, 'Valid transaction signature is required', 400);
    }

    const transaction = new Transaction(fromAddress.trim(), toAddress.trim(), Number(amount), Number(timestamp), signature.trim());
    blockchain.addTransaction(transaction);
    return sendCreated(res, { message: 'Signed transaction added to pending pool', transaction });
  } catch (err) {
    return sendError(res, err.message || 'Unable to add transaction', 400);
  }
};

/** Returns pending transactions. */
const getPendingTransactions = (_req, res) => {
  sendSuccess(res, { pendingTransactions: blockchain.pendingTransactions, count: blockchain.pendingTransactions.length });
};

/** Returns confirmed transactions from mined blocks. */
const getAllTransactions = (_req, res) => {
  const transactions = blockchain.getAllTransactions();
  sendSuccess(res, { transactions, count: transactions.length });
};

module.exports = { addTransaction, getPendingTransactions, getAllTransactions };
