const fs = require('fs/promises');
const path = require('path');
const logger = require('../utils/logger');

/**
 * blockchain.json shape:
 * {
 *   "version": 1,
 *   "difficulty": number,
 *   "miningReward": number,
 *   "chain": [{ "timestamp": number, "transactions": Transaction[], "previousHash": string, "nonce": number, "hash": string }],
 *   "pendingTransactions": [{ "fromAddress": string, "toAddress": string, "amount": number, "timestamp": number, "signature": string }]
 * }
 */
const STORAGE_PATH = path.join(process.cwd(), 'blockchain.json');

/** Serializes and writes blockchain state to disk. */
async function save(blockchain) {
  try {
    const payload = {
      version: 1,
      difficulty: blockchain.difficulty,
      miningReward: blockchain.miningReward,
      chain: blockchain.chain,
      pendingTransactions: blockchain.pendingTransactions,
    };
    await fs.writeFile(STORAGE_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    logger.info('Blockchain state saved');
  } catch (err) {
    logger.error(`Blockchain save failed: ${err.message}`);
  }
}

/** Loads saved blockchain state or returns null on missing/corrupt files. */
async function load() {
  try {
    const raw = await fs.readFile(STORAGE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.chain) || !Array.isArray(parsed.pendingTransactions)) {
      logger.warn('Invalid blockchain.json shape; starting fresh');
      return null;
    }
    logger.info('Blockchain state loaded');
    return parsed;
  } catch (err) {
    if (err.code === 'ENOENT') {
      logger.info('No saved blockchain state found; starting fresh');
      return null;
    }
    logger.warn(`Could not load blockchain.json; starting fresh: ${err.message}`);
    return null;
  }
}

/** Deletes saved blockchain state for tests/local resets. */
async function clear() {
  try {
    await fs.unlink(STORAGE_PATH);
    logger.info('Blockchain state cleared');
  } catch (err) {
    if (err.code !== 'ENOENT') logger.warn(`Could not clear blockchain state: ${err.message}`);
  }
}

module.exports = { save, load, clear, STORAGE_PATH };
