// server.js
const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
require('dotenv').config();
const morgan = require('morgan');
const app = express();
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
app.use(express.urlencoded({ extended: true }));
const amadeusService = require('./services/amadeusService');
// Database connection pool
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10
});

// Helper function to calculate distance between two points
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

// Get points of interest by destination and preferences
app.get('/api/pois', async (req, res) => {
    try {
        const { destinationId, preferences } = req.query;
        const preferencesArray = preferences.split(',');

        const [rows] = await pool.query(`
            SELECT p.*, c.name as category_name 
            FROM points_of_interest p
            JOIN categories c ON p.category_id = c.id
            WHERE p.destination_id = ? 
            AND c.name IN (?)
        `, [destinationId, preferencesArray]);

        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Create AI-generated itinerary
app.post('/api/generate-itinerary', async (req, res) => {
    try {
        const { destinationId, startDate, endDate, preferences, baseLocation } = req.body;

        // Get all relevant POIs
        const [pois] = await pool.query(`
            SELECT p.*, c.name as category_name 
            FROM points_of_interest p
            JOIN categories c ON p.category_id = c.id
            WHERE p.destination_id = ? 
            AND c.name IN (?)
        `, [destinationId, preferences]);

        // Calculate trip duration in days
        const start = new Date(startDate);
        const end = new Date(endDate);
        const tripDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24));

        // Simple AI algorithm to create itinerary
        const itinerary = [];
        let currentDay = 1;
        let currentLocation = baseLocation;

        while (currentDay <= tripDays) {
            const dayPlan = [];
            let dayTime = 9 * 60; // Start at 9 AM (in minutes)

            // Sort POIs by distance from current location
            const sortedPOIs = pois
                .filter(poi => !itinerary.flat().find(item => item.id === poi.id))
                .map(poi => ({
                    ...poi,
                    distance: calculateDistance(
                        currentLocation.latitude,
                        currentLocation.longitude,
                        poi.latitude,
                        poi.longitude
                    )
                }))
                .sort((a, b) => a.distance - b.distance);

            // Fill the day with activities
            while (dayTime < 17 * 60 && sortedPOIs.length > 0) { // End at 5 PM
                const poi = sortedPOIs.shift();
                const duration = poi.duration_minutes || 90; // Default 90 minutes if not specified

                dayPlan.push({
                    ...poi,
                    startTime: new Date(start.getTime() + (currentDay - 1) * 24 * 60 * 60 * 1000 + dayTime * 60 * 1000),
                    endTime: new Date(start.getTime() + (currentDay - 1) * 24 * 60 * 60 * 1000 + (dayTime + duration) * 60 * 1000)
                });

                dayTime += duration + 30; // Add 30 minutes for travel time
                currentLocation = poi;
            }

            itinerary.push(dayPlan);
            currentDay++;
        }

        res.json(itinerary);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get nearby restaurants
app.post('/api/restaurants', async (req, res) => {
    try {
        const { latitude, longitude, cuisineType, maxDistance } = req.query;

        const [restaurants] = await pool.query(`
            SELECT *
            FROM restaurants
            WHERE cuisine_type = ?
        `, [cuisineType]);

        const nearbyRestaurants = restaurants
            .map(restaurant => ({
                ...restaurant,
                distance: calculateDistance(
                    latitude,
                    longitude,
                    restaurant.latitude,
                    restaurant.longitude
                )
            }))
            .filter(restaurant => restaurant.distance <= maxDistance)
            .sort((a, b) => a.distance - b.distance);

        res.json(nearbyRestaurants);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// server.js
app.post('/api/get-airport-codes', async (req, res) => {
    try {
        const { keyword } = req.query;

        if (!keyword) {
            return res.status(400).json({ error: 'Keyword is required' });
        }

        console.log('Searching for airport:', keyword);
        const data = await amadeusService.getAirportCodes(keyword);

        if (!data || !data.data || data.data.length === 0) {
            return res.status(404).json({
                error: `No airports found for ${keyword}`,
                data: []
            });
        }

        res.json(data);
    } catch (error) {
        console.error('Airport code lookup failed:', error);
        res.status(error.response?.status || 500).json({
            error: 'Failed to fetch airport codes',
            details: error.message
        });
    }
});

// Endpoint to search flights
app.post('/api/search-flights', async (req, res) => {
    try {
        const requiredParams = ['originLocationCode', 'destinationLocationCode', 'departureDate'];
        const missingParams = requiredParams.filter(param => !req.body[param]);

        if (missingParams.length) {
            return res.status(400).json({
                error: `Missing required parameters: ${missingParams.join(', ')}`
            });
        }

        const data = await amadeusService.searchFlightOffers(req.body);
        res.json(data);
    } catch (error) {
        res.status(error.status || 500).json({
            error: error.message,
            details: error.details
        });
    }
});

app.post('/api/search-hotels', async (req, res) => {
    try {
        if (!req.body.cityCode) {
            return res.status(400).json({
                error: 'cityCode is required'
            });
        }

        const data = await amadeusService.searchHotelsByCity(req.body);
        res.json(data);
    } catch (error) {
        res.status(error.status || 500).json({
            error: error.message,
            details: error.details
        });
    }
});
const plannerRoutes = require('./routes/plannerRoutes');
app.use('/api', plannerRoutes);
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

