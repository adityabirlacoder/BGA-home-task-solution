const config = require('../config');
const logger = require('../utils/logger');
const { save, load } = require('../services/persistence.service');
const { Blockchain, Block, Transaction } = require('./blockchain');

const blockchain = new Blockchain(config.blockchain.difficulty, config.blockchain.miningReward);
blockchain.persist = () => save(blockchain);

/** Restores persisted blockchain state on startup when valid. */
const initialiseBlockchain = async () => {
  const savedState = await load();
  if (savedState) {
    blockchain.restore(savedState);
    if (blockchain.isChainValid()) {
      logger.info('Restored valid blockchain state');
      return;
    }
    logger.warn('Saved blockchain failed validation; starting fresh');
    blockchain.chain = [blockchain.createGenesisBlock()];
    blockchain.pendingTransactions = [];
  }
  logger.info('Started fresh blockchain state');
};

initialiseBlockchain().catch((err) => {
  logger.warn(`Blockchain initialisation failed; using fresh state: ${err.message}`);
});

module.exports = { blockchain, Blockchain, Block, Transaction };
