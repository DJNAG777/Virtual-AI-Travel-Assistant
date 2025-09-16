const axios = require('axios');

class ResilientGeocodingService {
    constructor(apiKey, options = {}) {
        this.apiKey = apiKey;
        this.rateLimitMs = options.rateLimitMs || 1100;
        this.maxRetries = options.maxRetries || 3;
        this.queue = [];
        this.processing = false;
        this.cache = new Map();
    }

    async getCoordinates(place) {
        // Handle both string and object inputs
        const placeName = typeof place === 'string' ? place : place.name;

        if (!placeName || typeof placeName !== 'string') {
            throw new Error('Invalid place name provided');
        }

        const cacheKey = placeName.toLowerCase();
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        return new Promise((resolve, reject) => {
            this.queue.push({
                placeName,
                resolve,
                reject,
                retries: 0
            });
            this.processQueue();
        });
    }

    async processQueue() {
        if (this.processing || this.queue.length === 0) return;
        this.processing = true;

        const request = this.queue[0];
        try {
            const response = await axios.get(
                `https://geocode.maps.co/search?q=${encodeURIComponent(request.placeName)}&api_key=${this.apiKey}`,
                { timeout: 5000 }
            );

            if (response.data && response.data.length > 0) {
                const location = response.data[0];
                const coordinates = {
                    latitude: parseFloat(location.lat),
                    longitude: parseFloat(location.lon)
                };

                this.cache.set(request.placeName.toLowerCase(), coordinates);
                request.resolve(coordinates);
            } else {
                throw new Error(`No coordinates found for "${request.placeName}"`);
            }
        } catch (error) {
            if (error.response?.status === 429 && request.retries < this.maxRetries) {
                request.retries++;
                const backoffTime = Math.pow(2, request.retries) * 1000;
                setTimeout(() => {
                    this.queue.push(request);
                }, backoffTime);
            } else {
                request.reject(new Error(`Geocoding error for "${request.placeName}": ${error.message}`));
            }
        } finally {
            this.queue.shift();
            this.processing = false;

            setTimeout(() => {
                this.processQueue();
            }, this.rateLimitMs);
        }
    }

    async batchGeocode(places) {
        const results = new Map();
        const errors = new Map();

        const uniquePlaces = places.reduce((acc, place) => {
            const name = typeof place === 'string' ? place : place.name;
            if (name && typeof name === 'string') {
                acc.add(name);
            }
            return acc;
        }, new Set());

        await Promise.all(
            Array.from(uniquePlaces).map(async placeName => {
                try {
                    const coords = await this.getCoordinates(placeName);
                    results.set(placeName, coords);
                } catch (error) {
                    errors.set(placeName, error.message);
                }
            })
        );

        return {
            successful: Object.fromEntries(results),
            failed: Object.fromEntries(errors)
        };
    }
}
module.exports = ResilientGeocodingService;