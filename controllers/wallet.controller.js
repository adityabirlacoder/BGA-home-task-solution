const crypto = require('crypto');
const { sendCreated } = require('../utils/response');
const { encodeJwk } = require('../models/blockchain');

/** Generates a secp256k1 wallet key pair using Node.js built-in crypto. */
const createWallet = (_req, res, next) => {
  try {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
      namedCurve: 'secp256k1',
    });
    sendCreated(res, {
      publicKey: encodeJwk(publicKey.export({ format: 'jwk' })),
      privateKey: encodeJwk(privateKey.export({ format: 'jwk' })),
      curve: 'secp256k1',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { createWallet };
