// plannerRoutes.js
const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const EnhancedTravelService = require('../services/geminiService');
const { validateDates, sanitizeInput } = require('../utils/validators');
const { ApiError, errorHandler } = require('../utils/errors');
const cache = require('../utils/cache');

// Initialize services
const travelService = new EnhancedTravelService();

// Route optimization helper functions
const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

const findNearestPlace = (currentLocation, places) => {
    return places.reduce((nearest, place) => {
        const distance = calculateDistance(
            currentLocation.latitude,
            currentLocation.longitude,
            place.latitude,
            place.longitude
        );

        if (!nearest || distance < nearest.distance) {
            return { ...place, distance };
        }
        return nearest;
    }, null);
};

const getSuggestedVisitTime = (place) => {
    const timeMap = {
        'museum': { duration: '2 hours', bestTime: 'Morning' },
        'park': { duration: '1.5 hours', bestTime: 'Afternoon' },
        'restaurant': { duration: '1 hour', bestTime: 'Flexible' },
        'landmark': { duration: '1 hour', bestTime: 'Morning' },
        'shopping': { duration: '2 hours', bestTime: 'Afternoon' },
        'entertainment': { duration: '3 hours', bestTime: 'Evening' },
        'religious': { duration: '1 hour', bestTime: 'Morning' },
        'cultural': { duration: '2 hours', bestTime: 'Morning' }
    };

    return timeMap[place.category?.toLowerCase()] || { duration: '1.5 hours', bestTime: 'Flexible' };
};

router.post('/optimize-route',
    rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }),
    compression(),
    [
        body('places').isArray().notEmpty(),
        body('startPoint').trim().notEmpty(),
        body('startDate').custom(validateDates),
        body('endDate').custom(validateDates)
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                throw new ApiError('Invalid input', 400, errors.array());
            }

            console.log('Received optimization request:', JSON.stringify(req.body, null, 2));
            const { places, startPoint, startDate, endDate } = req.body;

            // Calculate trip duration
            const start = new Date(startDate);
            const end = new Date(endDate);
            const tripDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) || 1;

            // Ensure places have required properties
            const validatedPlaces = places.map(place => ({
                id: place.id || `place_${Math.random().toString(36).substr(2, 9)}`,
                name: place.name,
                latitude: place.latitude || 0,
                longitude: place.longitude || 0,
                category: place.category || 'attraction'
            }));

            // Get AI-optimized route
            const aiOptimizedRoute = await travelService.optimizeRoute(
                validatedPlaces,
                startPoint,
                tripDays,
                startDate,
                endDate
            );

            // Enhanced optimization with precise timing
            const startLocation = {
                name: startPoint,
                latitude: validatedPlaces[0]?.latitude || 0,
                longitude: validatedPlaces[0]?.longitude || 0
            };

            // Split places across days
            const placesPerDay = Math.ceil(validatedPlaces.length / tripDays);
            const dailyRoutes = [];

            for (let day = 0; day < tripDays; day++) {
                const dayPlaces = validatedPlaces.slice(
                    day * placesPerDay,
                    (day + 1) * placesPerDay
                );

                if (dayPlaces.length > 0) {
                    const optimizedDayRoute = await optimizeDayRoute(
                        dayPlaces,
                        startLocation,
                        '09:00'
                    );

                    const currentDate = new Date(startDate);
                    currentDate.setDate(currentDate.getDate() + day);

                    dailyRoutes.push({
                        day: day + 1,
                        date: currentDate.toISOString().split('T')[0],
                        route: optimizedDayRoute,
                        dayNotes: `Day ${day + 1} itinerary`
                    });
                }
            }

            const enhancedRoute = {
                dailyRoutes,
                tripSummary: {
                    totalPlaces: validatedPlaces.length,
                    dailyBreakdown: `${tripDays} days, average ${placesPerDay} places per day`
                }
            };

            console.log('Sending optimized route:', JSON.stringify(enhancedRoute, null, 2));
            return res.json(enhancedRoute);
        } catch (error) {
            console.error('Route optimization error:', error);
            next(error);
        }
    }
);

// Update optimizeDayRoute function
const optimizeDayRoute = async (places, startLocation, startTime = '09:00') => {
    console.log('Optimizing day route for places:', places);
    const unvisited = [...places];
    const route = [];
    let currentLocation = startLocation;
    let currentTime = new Date(`2024-01-01 ${startTime}`);

    while (unvisited.length > 0) {
        const nearest = findNearestPlace(currentLocation, unvisited);
        if (!nearest) break;

        const visitTime = getSuggestedVisitTime(nearest);
        const travelTime = Math.ceil((nearest.distance || 15) * 10); // minutes
        currentTime = new Date(currentTime.getTime() + travelTime * 60000);

        const durationHours = parseInt(visitTime.duration) || 2;
        const endTime = new Date(currentTime.getTime() + durationHours * 60 * 60000);

        const stopDetails = {
            id: nearest.id,
            name: nearest.name,
            latitude: nearest.latitude,
            longitude: nearest.longitude,
            suggestedTime: `${formatTime(currentTime)} - ${formatTime(endTime)}`,
            estimatedDuration: `${durationHours} hours`,
            bestTimeToVisit: visitTime.bestTime,
            distanceFromPrevious: nearest.distance ? `${nearest.distance.toFixed(1)} km` : 'N/A'
        };

        route.push(stopDetails);
        console.log('Added stop to route:', stopDetails);

        currentLocation = nearest;
        currentTime = endTime;
        const index = unvisited.findIndex(p => p.id === nearest.id);
        if (index !== -1) unvisited.splice(index, 1);
    }

    return route;
};

// Helper function for time formatting
const formatTime = (date) => {
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
};

// Get suggested places with Gemini integration
router.post('/get-suggested-places',
    rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }),
    compression(),
    [
        body('destination').trim().notEmpty(),
        body('preferences').isArray().notEmpty()
    ],
    async (req, res, next) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                throw new ApiError('Invalid input', 400, errors.array());
            }

            const { destination, preferences } = req.body;

            // Check cache
            const cacheKey = `places:${destination}:${preferences.sort().join(',')}`;
            const cachedResponse = await cache.get(cacheKey);

            if (cachedResponse) {
                return res.json(JSON.parse(cachedResponse));
            }

            // Get AI-generated suggestions
            const suggestedPlaces = await travelService.getSuggestedPlaces(
                sanitizeInput(destination),
                preferences.map(sanitizeInput)
            );

            // Enhance suggestions with visit times
            const enhancedPlaces = {
                places: suggestedPlaces.places.map(place => ({
                    ...place,
                    ...getSuggestedVisitTime(place)
                }))
            };

            // Cache the enhanced suggestions
            await cache.set(cacheKey, JSON.stringify(enhancedPlaces), 3600);

            return res.json(enhancedPlaces);
        } catch (error) {
            next(error);
        }
    }
);

router.use(errorHandler);

module.exports = router;