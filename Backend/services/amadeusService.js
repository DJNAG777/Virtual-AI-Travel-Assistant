// services/amadeusService.js
const axios = require('axios');
const dotenv = require('dotenv');
dotenv.config();

class AmadeusApiService {
    constructor() {
        this.baseURL = process.env.AMADEUS_BASE_URL;
        this.codeBaseURL = process.env.CODE_BASE_URL;
        this.apiKey = process.env.AMADEUS_API_KEY;
        this.apiSecret = process.env.AMADEUS_SECRET_KEY;
        this.token = null;
        this.tokenExpiry = null;
    }

    async getAccessToken() {
        try {
            if (this.token && this.tokenExpiry && new Date() < this.tokenExpiry) {
                return this.token;
            }

            console.log('Getting new access token...');
            const response = await axios.post(
                'https://test.api.amadeus.com/v1/security/oauth2/token',
                `grant_type=client_credentials&client_id=${this.apiKey}&client_secret=${this.apiSecret}`,
                {
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded'
                    }
                }
            );

            this.token = response.data.access_token;
            this.tokenExpiry = new Date(Date.now() + response.data.expires_in * 1000);
            return this.token;
        } catch (error) {
            console.error('Authentication error:', error.response?.data || error.message);
            throw new Error(`Authentication failed: ${error.response?.data?.error || error.message}`);
        }
    }

    async getHeaders() {
        const token = await this.getAccessToken();
        return {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        };
    }

    async getAirportCodes(keyword) {
        try {
            const headers = await this.getHeaders();
            console.log('Searching airports with keyword:', keyword);

            const response = await axios.get(
                `${this.codeBaseURL}/reference-data/locations`,
                {
                    headers,
                    params: {
                        keyword,
                        subType: 'AIRPORT',
                        'page[limit]': 10,
                        view: 'LIGHT'
                    }
                }
            );

            return response.data;
        } catch (error) {
            console.error('Airport search error:', {
                status: error.response?.status,
                data: error.response?.data,
                message: error.message
            });
            throw error;
        }
    }

    async searchFlightOffers(params) {
        try {
            const headers = await this.getHeaders();
            const searchParams = {
                originLocationCode: params.originLocationCode,
                destinationLocationCode: params.destinationLocationCode,
                departureDate: params.departureDate,
                returnDate: params.returnDate,
                adults: params.adults || '1',
                max: params.max || '10',
                currencyCode: 'USD'
            };

            const response = await axios.get(`${this.baseURL}/shopping/flight-offers`, {
                headers,
                params: searchParams
            });

            return {
                data: response.data.data.map(flight => ({
                    id: flight.id,
                    price: flight.price,
                    itineraries: flight.itineraries,
                    validatingAirlineCodes: flight.validatingAirlineCodes
                }))
            };
        } catch (error) {
            throw this.formatError('Flight search failed', error);
        }
    }

    async searchHotelsByCity(params) {
        try {
            const headers = await this.getHeaders();
            const searchParams = {
                cityCode: params.cityCode,
                radius: params.radius || 50,
                radiusUnit: params.radiusUnit || 'KM',
                ratings: params.ratings?.join(',') || '3,4,5',
                hotelSource: 'ALL'
            };

            const response = await axios.get(
                `${this.codeBaseURL}/reference-data/locations/hotels/by-city`,
                {
                    headers,
                    params: searchParams
                }
            );

            return {
                data: response.data.data.map(hotel => ({
                    hotelId: hotel.hotelId,
                    name: hotel.name,
                    rating: hotel.rating,
                    address: hotel.address,
                    amenities: hotel.amenities
                }))
            };
        } catch (error) {
            throw this.formatError('Hotel search failed', error);
        }
    }

    formatError(message, error) {
        return {
            message,
            status: error.response?.status || 500,
            details: error.response?.data?.errors || error.message
        };
    }
}

module.exports = new AmadeusApiService();