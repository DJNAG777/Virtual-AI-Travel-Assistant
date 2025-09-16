// middleware/auth.js
const { ApiError } = require('../utils/errors');

const auth = (req, res, next) => {
    const apiKey = req.headers['x-api-key'];

    // For development, you might want to bypass this check
    if (process.env.NODE_ENV === 'development') {
        return next();
    }

    if (!apiKey || apiKey !== process.env.API_KEY) {
        throw new ApiError('Unauthorized', 401);
    }

    next();
};

module.exports = auth;