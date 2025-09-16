import axios from 'axios';
// import { configDotenv } from 'dotenv';
class AmadeusApiService {
    constructor() {
        this.baseURL = import.meta.env.VITE_AMADEUS_BASE_URL;
        this.apiKey = import.meta.env.VITE_AMADEUS_API_KEY;
        this.apiSecret = import.meta.env.VITE_AMADEUS_SECRET_KEY;
        this.token = null;
        this.tokenExpiry = null;
        this.getcodeBaseURL = import.meta.env.VITE_CODE_BASE_URL;
    }

    async getAccessToken() {
        if (this.token && this.tokenExpiry && new Date() < this.tokenExpiry) {
            return this.token;
        }
        // console.log(this.apiKey, this.apiSecret);
        try {
            const response = await axios.post(
                'https://test.api.amadeus.com/v1/security/oauth2/token',
                new URLSearchParams({
                    grant_type: 'client_credentials',
                    client_id: this.apiKey,
                    client_secret: this.apiSecret,
                }),
                {
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                    },
                }
            );

            this.token = response.data.access_token;
            this.tokenExpiry = new Date(Date.now() + response.data.expires_in * 1000);
            return this.token;
        } catch (error) {
            throw new Error(`Failed to obtain access token: ${error.message}`);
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
            const response = await axios.get(
                `${this.getcodeBaseURL}/reference-data/locations`,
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

            console.log('Amadeus API Response:', response.data);
            return response.data;
        } catch (error) {
            console.error('Amadeus API Error:', error.response?.data || error.message);
            throw error;
        }
    }

    async searchFlightOffers(params) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.baseURL}/shopping/flight-offers`, {
                headers,
                params: {
                    originLocationCode: params.origin,
                    destinationLocationCode: params.destination,
                    departureDate: params.departureDate,
                    returnDate: params.returnDate,
                    adults: params.adults || 1,
                    max: params.max || 20,
                    currencyCode: params.currency || 'USD',
                    ...params.additionalParams
                }
            });

            return response.data;
        } catch (error) {
            throw new Error('Flight search failed: ' + error.message);
        }
    }

    async searchHotelsByCity(params) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.baseURL}/reference-data/locations/hotels/by-city`, {
                headers,
                params: {
                    cityCode: params.cityCode,
                    radius: params.radius || 5,
                    radiusUnit: params.radiusUnit || 'KM',
                    hotelSource: params.hotelSource || 'ALL',
                    ...params.additionalParams
                }
            });

            return response.data;
        } catch (error) {
            throw new Error('Hotel city search failed: ' + error.message);
        }
    }

    async getHotelOffers(params) {
        try {
            const headers = await this.getHeaders();
            const response = await axios.get(`${this.baseURL}/shopping/hotel-offers`, {
                headers,
                params: {
                    hotelIds: Array.isArray(params.hotelIds) ? params.hotelIds.join(',') : params.hotelIds,
                    checkInDate: params.checkInDate,
                    checkOutDate: params.checkOutDate,
                    adults: params.adults || 1,
                    roomQuantity: params.roomQuantity || 1,
                    currency: params.currency || 'USD',
                    ...params.additionalParams
                }
            });

            return response.data;
        } catch (error) {
            throw new Error('Hotel offers search failed: ' + error.message);
        }
    }
}

export default AmadeusApiService;