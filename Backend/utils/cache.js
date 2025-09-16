// utils/cache.js
const NodeCache = require('node-cache');
const cache = new NodeCache({ stdTTL: 3600 }); // Default 1 hour TTL

module.exports = {
    get: async (key) => {
        return cache.get(key);
    },
    set: async (key, value, ttl = 3600) => {
        return cache.set(key, value, ttl);
    },
    del: async (key) => {
        return cache.del(key);
    }
};