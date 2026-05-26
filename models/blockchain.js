const crypto = require('crypto');
const { ec: EC } = require('elliptic');
const ec = new EC('secp256k1');

/** Encodes a public/private JWK object as a base64 wallet string. */
function encodeJwk(jwk) {
  return Buffer.from(JSON.stringify(jwk), 'utf8').toString('base64');
}

/** Decodes a base64 wallet string back to a JWK object. */
function decodeJwk(value) {
  return JSON.parse(Buffer.from(value, 'base64').toString('utf8'));
}

/** Converts supported private key formats into a Node KeyObject. */
function normalizePrivateKey(signingKey) {
  if (typeof signingKey === 'object' && signingKey.type === 'private') return signingKey;
  if (typeof signingKey === 'string' && signingKey.includes('BEGIN PRIVATE KEY')) {
    return crypto.createPrivateKey(signingKey);
  }
  if (typeof signingKey === 'string') {
    return crypto.createPrivateKey({ key: decodeJwk(signingKey), format: 'jwk' });
  }
  throw new Error('Unsupported private key format');
}

/** A mined block in the blockchain. */
class Block {
  constructor(timestamp, transactions, previousHash = '') {
    this.timestamp = timestamp;
    this.transactions = transactions;
    this.previousHash = previousHash;
    this.nonce = 0;
    this.hash = this.calculateHash();
  }

  /** Restores a block from persisted JSON. */
  static fromJSON(raw) {
    const block = new Block(
      raw.timestamp,
      (raw.transactions || []).map((tx) => Transaction.fromJSON(tx)),
      raw.previousHash
    );
    block.nonce = raw.nonce || 0;
    block.hash = raw.hash || block.calculateHash();
    return block;
  }

  /** Calculates the block hash. */
  calculateHash() {
    return crypto
      .createHash('sha256')
      .update(this.previousHash + this.timestamp + JSON.stringify(this.transactions) + this.nonce)
      .digest('hex');
  }

  /** Runs proof of work until the hash has the required leading zeroes. */
  mineBlock(difficulty) {
    const target = '0'.repeat(difficulty);
    while (!this.hash.startsWith(target)) {
      this.nonce += 1;
      this.hash = this.calculateHash();
    }
  }

  /** Verifies all transactions inside the block. */
  hasValidTransactions() {
    return this.transactions.every((tx) => tx.isValid());
  }
}

/** A signed value transfer between two cryptographic wallet public keys. */
class Transaction {
  constructor(fromAddress, toAddress, amount, timestamp = Date.now(), signature = '') {
    this.fromAddress = fromAddress;
    this.toAddress = toAddress;
    this.amount = Number(amount);
    this.timestamp = Number(timestamp);
    this.signature = signature;
  }

  /** Restores a transaction from persisted JSON. */
  static fromJSON(raw) {
    return new Transaction(raw.fromAddress, raw.toAddress, raw.amount, raw.timestamp, raw.signature || '');
  }

  /** Canonical payload used for both signing and verification. */
  getSigningPayload() {
    return `${this.fromAddress}|${this.toAddress}|${this.amount}|${this.timestamp}`;
  }

  /** Returns the SHA-256 transaction hash in hex form. */
  calculateHash() {
    return crypto.createHash('sha256').update(this.getSigningPayload()).digest('hex');
  }

  /** Signs the transaction hash with the sender's secp256k1 private key. */
  signTransaction(signingKey) {
    const privateKey = normalizePrivateKey(signingKey);
    const privateJwk = privateKey.export({ format: 'jwk' });
    const publicKey = crypto.createPublicKey(privateKey).export({ format: 'jwk' });
    if (encodeJwk(publicKey) !== this.fromAddress) {
      throw new Error('You cannot sign transactions for another wallet');
    }

    const privateD = Buffer.from(privateJwk.d.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('hex');
    const key = ec.keyFromPrivate(privateD, 'hex');
    const digestHex = crypto.createHash('sha256').update(this.getSigningPayload()).digest('hex');
    const signature = key.sign(digestHex, { canonical: true });
    const r = signature.r.toString('hex').padStart(64, '0');
    const s = signature.s.toString('hex').padStart(64, '0');
    this.signature = Buffer.from(r + s, 'hex').toString('base64');
  }

  /** Verifies the secp256k1 ECDSA signature. Mining rewards are allowed unsigned. */
  isValid() {
    if (this.fromAddress === null) return true;
    if (!this.fromAddress || !this.toAddress || !this.signature) return false;
    if (!Number.isFinite(this.amount) || this.amount <= 0) return false;
    if (!Number.isFinite(this.timestamp)) return false;

    try {
      const publicJwk = decodeJwk(this.fromAddress);
      const x = Buffer.from(publicJwk.x.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('hex');
      const y = Buffer.from(publicJwk.y.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('hex');
      const key = ec.keyFromPublic({ x, y }, 'hex');
      const digestHex = crypto.createHash('sha256').update(this.getSigningPayload()).digest('hex');
      const signatureHex = Buffer.from(this.signature, 'base64').toString('hex');
      if (signatureHex.length !== 128) return false;
      return key.verify(digestHex, {
        r: signatureHex.slice(0, 64),
        s: signatureHex.slice(64, 128),
      });
    } catch (_) {
      return false;
    }
  }
}

/** In-memory blockchain with signed transaction enforcement and persistence hooks. */
class Blockchain {
  constructor(difficulty = 2, miningReward = 100) {
    this.chain = [this.createGenesisBlock()];
    this.difficulty = difficulty;
    this.pendingTransactions = [];
    this.miningReward = miningReward;
    this.persist = null;
  }

  /** Creates the first block in the chain. */
  createGenesisBlock() {
    return new Block(Date.now(), [], '0');
  }

  /** Returns the latest block. */
  getLatestBlock() {
    return this.chain[this.chain.length - 1];
  }

  /** Restores saved chain and pending transactions with class prototypes. */
  restore(state) {
    this.chain = (state.chain || []).map((block) => Block.fromJSON(block));
    this.pendingTransactions = (state.pendingTransactions || []).map((tx) => Transaction.fromJSON(tx));
    this.difficulty = state.difficulty || this.difficulty;
    this.miningReward = state.miningReward || this.miningReward;
  }

  /** Mines all pending transactions and adds a mining reward. */
  minePendingTransactions(miningRewardAddress) {
    this.pendingTransactions.push(new Transaction(null, miningRewardAddress, this.miningReward));
    const block = new Block(Date.now(), this.pendingTransactions, this.getLatestBlock().hash);
    block.mineBlock(this.difficulty);
    this.chain.push(block);
    this.pendingTransactions = [];
    this.persistState();
  }

  /** Adds a signed transaction to the pending pool. */
  addTransaction(transaction) {
    if (!transaction.fromAddress || !transaction.toAddress) {
      throw new Error('Transaction must include from and to address');
    }
    if (!transaction.isValid()) {
      throw new Error('Cannot add unsigned or invalid transaction to chain');
    }
    this.pendingTransactions.push(transaction);
    this.persistState();
  }

  /** Executes the configured persistence hook safely. */
  persistState() {
    if (typeof this.persist === 'function') this.persist();
  }

  /** Computes confirmed balance for an address. */
  getBalanceOfAddress(address) {
    let balance = 0;
    for (const block of this.chain) {
      for (const tx of block.transactions) {
        if (tx.fromAddress === address) balance -= tx.amount;
        if (tx.toAddress === address) balance += tx.amount;
      }
    }
    return balance;
  }

  /** Validates hashes, links, and signatures across the chain. */
  isChainValid() {
    for (let i = 1; i < this.chain.length; i += 1) {
      const current = this.chain[i];
      const previous = this.chain[i - 1];
      if (!current.hasValidTransactions()) return false;
      if (current.hash !== current.calculateHash()) return false;
      if (current.previousHash !== previous.hash) return false;
    }
    return true;
  }

  /** Returns all confirmed transactions. */
  getAllTransactions() {
    return this.chain.flatMap((block) => block.transactions);
  }
}

module.exports = { Blockchain, Block, Transaction, encodeJwk, decodeJwk };
