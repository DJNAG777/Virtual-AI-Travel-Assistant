const axios = require('axios');
const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config();
const ResilientGeocodingService = require('./resilientGeocodingService');
// Update the EnhancedTravelService to use the new geocoding service
class EnhancedTravelService {
    constructor() {
        // this.geocodingService = new ResilientGeocodingService(process.env.GEOCODE_API_KEY);
        this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        this.model = this.genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        this.geocoder = new ResilientGeocodingService(process.env.GEOCODE_API_KEY);
    }

    async getCoordinates(placeName) {
        return await this.geocoder.getCoordinates(placeName);
    }

    // Rest of the EnhancedTravelService class remains the same





    async getVisitTimeFromGemini(place) {
        const prompt = `
        Suggest the best time to visit and duration for this place: ${place.name}
        Consider the place type/category: ${place.categories?.join(', ') || 'general attraction'}
        
        Format response as JSON:
        {
            "duration": "X hours",
            "bestTime": "Morning/Afternoon/Evening",
            "reasoning": "Brief explanation"
        }`;

        try {
            const result = await this.generateContent(prompt);
            return {
                duration: result.duration || '2 hours',
                bestTime: result.bestTime || 'Flexible',
                notes: result.reasoning || ''
            };
        } catch (error) {
            console.error('Error getting visit time from Gemini:', error);
            return getSuggestedVisitTime(place); // Fallback to original function
        }
    }

    async optimizeRoute(places, startPoint, tripDays, startDate, endDate) {
        try {
            const prompt = `
            Create an optimized ${tripDays}-day route for these places in ${startPoint}:
            ${places.map(p => p.name).join(', ')}
            
            Trip dates: ${startDate} to ${endDate}
            
            Return as JSON with:
            - Daily routes with times
            - Travel time estimates
            - Visit duration suggestions
            - Navigation notes`;

            const result = await this.model.generateContent(prompt);
            const response = result.response.text();

            const jsonData = this.cleanJsonString(response);
            const tripData = jsonData.trip || jsonData;

            // Transform the response into the expected format
            const dailyRoutes = this.groupLocationsByDate(tripData.locations || []);

            return {
                dailyRoutes: dailyRoutes.map((dayLocations, index) => ({
                    day: index + 1,
                    date: dayLocations[0]?.date || startDate,
                    route: dayLocations.map(location => ({
                        id: `stop_${location.name.replace(/\s+/g, '_')}`,
                        name: location.name,
                        suggestedTime: location.time,
                        notes: location.notes,
                        estimatedDuration: location.duration,
                        coordinates: {
                            latitude: location.coordinates?.[0],
                            longitude: location.coordinates?.[1]
                        }
                    })),
                    dayNotes: tripData.notes
                })),
                tripSummary: {
                    totalPlaces: places.length,
                    dailyBreakdown: tripData.notes
                }
            };
        } catch (error) {
            console.error("Route optimization error:", error);
            throw new Error("Failed to optimize route");
        }
    }


    async getSuggestedPlaces(destination, preferences) {
        const destinationCoords = await this.getCoordinates(destination);

        const prompt = `
        Recommend at least 15 places in ${destination} (coordinates: ${destinationCoords.latitude}, ${destinationCoords.longitude}) 
        matching these preferences: ${preferences.join(', ')}.
        
        For each place, provide:
        1. Name and description
        2. Categories/types
        3. Ideal duration and best time to visit
        4. Any special considerations

        Return as structured JSON with this exact format:
        {
            "places": [
                {
                    "id": "place_1",
                    "name": "Place Name",
                    "description": "Brief description",
                    "categories": ["Category1", "Category2"],
                    "duration": "X hours",
                    "bestTime": "Specific time",
                    "specialConsiderations": "Any notes"
                }
            ]
        }`;

        try {
            const result = await this.generateContent(prompt);

            // Handle case where result doesn't contain places array
            if (!result || !result.places) {
                console.error('Invalid response format:', result);
                return {
                    places: [{
                        id: 'place_1',
                        name: destination,
                        description: 'Information temporarily unavailable',
                        categories: preferences,
                        duration: 'Flexible',
                        bestTime: 'Anytime'
                    }]
                };
            }

            // Enrich places with coordinates and visit times
            const enrichedPlaces = await Promise.all(result.places.map(async (place, index) => {
                try {
                    const coordinates = await this.getCoordinates(place.name);
                    const visitTime = await this.getVisitTimeFromGemini({
                        name: place.name,
                        categories: place.categories || []
                    });

                    return {
                        ...place,
                        id: place.id || `place_${index + 1}`,
                        ...coordinates,
                        ...visitTime
                    };
                } catch (error) {
                    console.error(`Error enriching place ${place.name}:`, error);
                    // Return place without enrichment rather than failing
                    return {
                        ...place,
                        id: place.id || `place_${index + 1}`
                    };
                }
            }));

            return { places: enrichedPlaces };
        } catch (error) {
            console.error("Error getting suggested places:", error);
            // Return basic response instead of throwing
            return {
                places: [{
                    id: 'place_1',
                    name: destination,
                    description: 'Information temporarily unavailable',
                    categories: preferences,
                    duration: 'Flexible',
                    bestTime: 'Anytime'
                }]
            };
        }
    }

    // Improved JSON cleaning function
    groupLocationsByDate(locations) {
        const grouped = new Map();

        locations.forEach(location => {
            const date = location.date;
            if (!grouped.has(date)) {
                grouped.set(date, []);
            }
            grouped.get(date).push(location);
        });

        return Array.from(grouped.values());
    }

    cleanJsonString(jsonStr) {
        try {
            // Find JSON content within code blocks or directly
            const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/) ||
                jsonStr.match(/(\{[\s\S]*\})/);

            if (!jsonMatch) {
                throw new Error("No valid JSON found in response");
            }

            const cleaned = jsonMatch[1]
                .replace(/```json\s*|\s*```/g, '')
                .replace(/([''])/g, '"')
                .trim();

            return JSON.parse(cleaned);
        } catch (error) {
            console.error("JSON parsing error:", error);
            throw new Error("Invalid JSON format in response");
        }
    }
    formatNonJsonResponse(text) {
        try {
            const lines = text.split('\n').filter(line => line.trim());

            // If it looks like a route response
            if (text.toLowerCase().includes('route') || text.includes('itinerary')) {
                return {
                    route: lines.map((line, index) => ({
                        id: `stop_${index + 1}`,
                        name: line.replace(/^\d+\.\s*/, '').split(' - ')[0].trim(),
                        suggestedTime: line.includes(' - ') ? line.split(' - ')[1].trim() : 'Flexible',
                        notes: ''
                    }))
                };
            }

            // Default to places response
            return {
                places: lines.map((line, index) => ({
                    id: `place_${index + 1}`,
                    name: line.replace(/^\d+\.\s*/, '').split(' - ')[0].trim(),
                    description: line.includes(' - ') ? line.split(' - ')[1].trim() : '',
                    categories: [],
                    duration: 'Flexible',
                    bestTime: 'Anytime'
                }))
            };
        } catch (error) {
            console.error('Error formatting non-JSON response:', error);
            throw new Error('Failed to format response');
        }
    }

    async generateContent(prompt) {
        try {
            const result = await this.model.generateContent(prompt);
            const response = result.response.text();

            console.log('Raw Gemini response:', response);

            // Try to find and parse JSON from the response
            let jsonData;
            try {
                // First try to extract JSON from code blocks
                const jsonMatch = response.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
                if (jsonMatch) {
                    const cleanedJson = this.cleanJsonString(jsonMatch[1]);
                    console.log('Cleaned JSON from code block:', cleanedJson);
                    jsonData = JSON.parse(cleanedJson);
                } else {
                    // Try to find JSON without code blocks
                    const possibleJson = response.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
                    if (possibleJson) {
                        const cleanedJson = this.cleanJsonString(possibleJson[0]);
                        console.log('Cleaned direct JSON:', cleanedJson);
                        jsonData = JSON.parse(cleanedJson);
                    }
                }
            } catch (parseError) {
                console.log('JSON parsing failed:', parseError);
                return this.formatNonJsonResponse(response);
            }

            return jsonData || this.formatNonJsonResponse(response);
        } catch (error) {
            console.error("Gemini API Error:", error);
            throw new Error("Failed to process request");
        }
    }

    cleanJsonString(jsonStr) {
        // First remove any markdown code block syntax
        let cleaned = jsonStr.replace(/```json\s*|\s*```/g, '');

        try {
            // Try parsing it directly first
            JSON.parse(cleaned);
            return cleaned;
        } catch (e) {
            // If direct parsing fails, apply more aggressive cleaning
            cleaned = cleaned
                // Replace single quotes with double quotes
                .replace(/'/g, '"')
                // Add quotes to unquoted property names
                .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
                // Fix any missing commas between array elements
                .replace(/}(\s*){/g, '},{')
                // Remove trailing commas in arrays and objects
                .replace(/,(\s*[}\]])/g, '$1')
                // Ensure proper spacing after colons
                .replace(/":(\S)/g, '": $1')
                // Remove any extra commas
                .replace(/,\s*,/g, ',')
                // Remove any extra whitespace
                .replace(/\s+/g, ' ')
                // Remove any escaped quotes within quotes
                .replace(/\\"([^"]*)\\"(?=\s*[,}])/g, '"$1"')
                // Fix double quotes within quoted strings
                .replace(/"([^"]*)""/g, '"$1"')
                // Handle any unescaped newlines within strings
                .replace(/(?<!\\)\n/g, '\\n')
                .trim();

            // Try to parse again to validate
            try {
                JSON.parse(cleaned);
                return cleaned;
            } catch (e2) {
                console.error('Failed to clean JSON string:', e2);
                console.log('Original string:', jsonStr);
                console.log('Cleaned string:', cleaned);
                throw new Error('Could not parse JSON response');
            }
        }
    }



    // async optimizeRoute(places, startPoint, tripDays, startDate, endDate) {
    //     const prompt = `
    //     Create an optimized day-by-day route for visiting these places in ${startPoint}:
    //     ${places.map((p, i) => `${i + 1}. ${p.name}`).join('\n')}

    //     Trip details:
    //     - Duration: ${tripDays} days
    //     - Start date: ${startDate}
    //     - End date: ${endDate}
    //     - Hours: 9:00 AM to 5:00 PM each day

    //     Please organize the route day by day, considering:
    //     - Opening hours of attractions
    //     - Geographic proximity
    //     - Logical flow of activities
    //     - Balanced number of activities per day
    //     - Travel time between locations

    //     Return the response in this exact JSON format:
    //     {
    //       "dailyRoutes": [
    //         {
    //           "day": 1,
    //           "date": "YYYY-MM-DD",
    //           "route": [
    //             {
    //               "id": "stop_1",
    //               "name": "Place Name",
    //               "suggestedTime": "10:00 AM - 11:30 AM",
    //               "notes": "Brief note",
    //               "estimatedDuration": "1.5 hours"
    //             }
    //           ],
    //           "dayNotes": "Optional notes"
    //         }
    //       ],
    //       "tripSummary": {
    //         "totalPlaces": 10,
    //         "dailyBreakdown": "Brief overview"
    //       }
    //     }`;

    //     try {
    //         const result = await this.model.generateContent(prompt);
    //         const response = result.response.text();

    //         // Log the raw response for debugging
    //         console.log('Raw Gemini response:', response);

    //         try {
    //             // Try to extract JSON from the response
    //             const jsonMatch = response.match(/```(?:json)?\s*([\s\S]*?)\s*```/) || response.match(/(\{[\s\S]*\})/);

    //             if (!jsonMatch) {
    //                 console.log('No JSON found in response, falling back to text parsing');
    //                 return this.formatNonJsonRouteResponse(response, tripDays, startDate);
    //             }

    //             const cleanedJson = this.cleanJsonString(jsonMatch[1]);
    //             return JSON.parse(cleanedJson);
    //         } catch (parseError) {
    //             console.error('JSON parsing error:', parseError);
    //             console.log('Falling back to text parsing');
    //             return this.formatNonJsonRouteResponse(response, tripDays, startDate);
    //         }
    //     } catch (error) {
    //         console.error("Gemini API Error:", error);
    //         throw new Error("Failed to optimize route");
    //     }
    // }

    formatNonJsonRouteResponse(text, tripDays, startDate) {
        try {
            const lines = text.split('\n').filter(line => line.trim());
            const placesPerDay = Math.ceil(lines.length / tripDays);

            const dailyRoutes = Array.from({ length: tripDays }, (_, dayIndex) => {
                const dayDate = new Date(startDate);
                dayDate.setDate(dayDate.getDate() + dayIndex);

                const dayStops = lines
                    .slice(dayIndex * placesPerDay, (dayIndex + 1) * placesPerDay)
                    .map((line, stopIndex) => ({
                        id: `stop_${dayIndex + 1}_${stopIndex + 1}`,
                        name: line.replace(/^\d+\.\s*/, '').split(' - ')[0].trim(),
                        suggestedTime: line.includes(' - ') ? line.split(' - ')[1].trim() : 'Flexible',
                        notes: '',
                        estimatedDuration: '1-2 hours'
                    }));

                return {
                    day: dayIndex + 1,
                    date: dayDate.toISOString().split('T')[0],
                    route: dayStops,
                    dayNotes: `Day ${dayIndex + 1} activities`
                };
            });

            return {
                dailyRoutes,
                tripSummary: {
                    totalPlaces: lines.length,
                    dailyBreakdown: `Average of ${placesPerDay} places per day`
                }
            };
        } catch (error) {
            console.error('Error formatting non-JSON response:', error);
            throw new Error('Failed to format route response');
        }
    }

    // async getSuggestedPlaces(destination, preferences) {
    //     const prompt = `
    //     Recommend atleast 15 places to visit in ${destination} based on these preferences: ${preferences.join(', ')}.

    //     Format your response strictly as a JSON object with this structure:
    //     {
    //       "places": [
    //         {
    //           "id": "place_1",
    //           "name": "Place Name",
    //           "description": "Brief description",
    //           "categories": ["Category1", "Category2"],
    //           "duration": "2 hours",
    //           "bestTime": "Morning"
    //         }
    //       ]
    //     }

    //     Use double quotes for all property names and string values.`;

    //     return await this.generateContent(prompt);
    // }
}
module.exports = EnhancedTravelService;