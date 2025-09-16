import React, { useState, useEffect } from 'react';
import { PlaneIcon, Hotel, MapPin, Calendar, Navigation2 } from 'lucide-react';
import AmadeusApiService from './AmadeusApiService';
import RouteSection from './RouteSection';


const TravelPlanner = () => {
  const [state, setState] = useState({
    startPoint: '',
    destination: '',
    startDate: '',
    endDate: '',
    preferences: [],
    constraints: '',
    flights: [],
    hotels: [],
    selectedFlight: null,
    selectedHotel: null,
    suggestedPlaces: [],
    selectedPlaces: [],
    optimizedRoute: [],
    loading: false,
    error: null,
    activeStep: 0,
    hotelPrices: {},
  });

  const amadeusService = new AmadeusApiService();

  const PREFERENCES = [
    'Museums', 'Landmarks', 'Parks', 'Entertainment',
    'Shopping', 'Historical', 'Religious', 'Food & Drink'
  ];
  const getTripDays = () => {
    if (!state.startDate || !state.endDate) return 0;
    const start = new Date(state.startDate);
    const end = new Date(state.endDate);
    return Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
  };

  const handleRouteUpdate = (newRoute) => {
    setState(prev => ({ ...prev, optimizedRoute: newRoute }));
  };

  // In TravelPlanner.jsx
  const getIATACode = async (cityName) => {
    try {
      console.log('Fetching IATA code for:', cityName);
      const response = await fetch(
        `http://localhost:3001/api/get-airport-codes?keyword=${encodeURIComponent(cityName)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log('IATA code response:', data);

      if (data && data.data && data.data.length > 0) {
        return data.data[0].iataCode;
      }

      throw new Error(`No airport found for ${cityName}`);
    } catch (error) {
      console.error(`Error fetching IATA code for ${cityName}:`, error);
      setState(prev => ({
        ...prev,
        error: `Could not find airport code for ${cityName}: ${error.message}`
      }));
      return null;
    }
  };


  const searchFlights = async () => {
    try {
      setState(prev => ({ ...prev, loading: true, error: null }));

      const originCode = await getIATACode(state.startPoint);
      const destinationCode = await getIATACode(state.destination);

      if (!originCode || !destinationCode) {
        throw new Error('Invalid origin or destination airport code');
      }

      const searchParams = {
        originLocationCode: originCode,
        destinationLocationCode: destinationCode,
        departureDate: state.startDate,
        returnDate: state.endDate,
        adults: '1', // Add more parameters as needed
        max: '10'    // Limit results
      };

      const response = await fetch('http://localhost:3001/api/search-flights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(searchParams)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch flights');
      }

      const data = await response.json();

      if (!data.data || data.data.length === 0) {
        throw new Error('No flights found for the specified route and dates');
      }

      setState(prev => ({
        ...prev,
        flights: data.data,
        loading: false
      }));
    } catch (error) {
      console.error('Flight search error:', error);
      setState(prev => ({
        ...prev,
        error: error.message,
        loading: false,
        flights: []
      }));
    }
  };

  const searchHotels = async () => {
    try {
      setState(prev => ({ ...prev, loading: true, error: null }));

      // First get the IATA code for the destination city
      const cityCode = await getIATACode(state.destination);

      if (!cityCode) {
        throw new Error(`Could not find airport code for destination: ${state.destination}`);
      }

      const searchParams = {
        cityCode: cityCode,
        checkInDate: state.startDate,
        checkOutDate: state.endDate,
        radius: 50, // Search radius in KM
        radiusUnit: 'KM',
        ratings: ['3', '4', '5'] // Hotel ratings to include
      };

      const response = await fetch('http://localhost:3001/api/search-hotels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(searchParams)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch hotels');
      }

      const data = await response.json();
      console.log(data);

      if (!data.data || data.data.length === 0) {
        throw new Error('No hotels found for the specified location and dates');
      }

      setState(prev => ({
        ...prev,
        hotels: data.data,
        loading: false
      }));
    } catch (error) {
      console.error('Hotel search error:', error);
      setState(prev => ({
        ...prev,
        error: error.message,
        loading: false,
        hotels: []
      }));
    }
    console.log(state.hotels);
  };



  const handleGetSuggestedPlaces = async () => {
    try {
      setState(prev => ({ ...prev, loading: true, error: null }));
      const response = await fetch('http://localhost:3001/api/get-suggested-places', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: state.destination,
          preferences: state.preferences,
          selectedHotel: state.selectedHotel
        })
      });

      const data = await response.json();
      setState(prev => ({
        ...prev,
        suggestedPlaces: data.places,
        loading: false
      }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: 'Failed to fetch suggested places',
        loading: false
      }));
    }
  };

  const handleEditStop = (updatedPlace) => {
    setState(prev => ({
      ...prev,
      optimizedRoute: prev.optimizedRoute.map(place =>
        place.id === updatedPlace.id ? updatedPlace : place
      )
    }));
  };

  // Modify handleOptimizeRoute with proper error handling
  const GEOCODING_DELAY = 1100; // 1.1 seconds to stay under rate limit

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  const getGeocodedLocations = async (places) => {
    const geocodedPlaces = [];

    for (const place of places) {
      try {
        await sleep(GEOCODING_DELAY);
        const response = await fetch(
          `https://geocode.maps.co/search?q=${encodeURIComponent(place.name)}&api_key=6772e59520f66934893616vwu2b1285`
        );

        if (response.status === 429) {
          throw new Error('Geocoding rate limit exceeded. Please try again later.');
        }

        if (!response.ok) {
          throw new Error(`Geocoding failed: ${response.statusText}`);
        }

        const data = await response.json();
        if (data.length > 0) {
          geocodedPlaces.push({
            ...place,
            latitude: parseFloat(data[0].lat),
            longitude: parseFloat(data[0].lon)
          });
        }
      } catch (error) {
        console.error(`Geocoding error for ${place.name}:`, error);
      }
    }
    return geocodedPlaces;
  };

  const handleOptimizeRoute = async () => {
    try {
      setState(prev => ({ ...prev, loading: true, error: null }));

      if (!state.selectedPlaces.length) {
        throw new Error('Please select places before optimizing route');
      }

      // Geocode places first
      console.log('Geocoding selected places:', state.selectedPlaces);
      const geocodedPlaces = await getGeocodedLocations(state.selectedPlaces);

      if (geocodedPlaces.length === 0) {
        throw new Error('Unable to geocode selected places. Please try again later.');
      }

      // Before making the optimize route API call
      const payload = {
        places: state.selectedPlaces.map(place => ({
          id: place.id,
          name: place.name,
          latitude: place.latitude || 0,
          longitude: place.longitude || 0,
          category: place.category || 'attraction'
        })),
        startPoint: state.selectedHotel.name,
        startDate: state.startDate,
        endDate: state.endDate
      };
      console.log('Optimizing route with payload:', payload);
      const response = await fetch('http://localhost:3001/api/optimize-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      console.log('Optimize route response:', response);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to optimize route');
      }

      const data = await response.json();
      console.log('Optimize route response:', data);
      const flattenedRoute = data.dailyRoutes.map((day, index) => ({
        ...day,
        dayNumber: index + 1,
        route: day.route
      }));
      console.log('Optimized route:', flattenedRoute);

      setState(prev => ({
        ...prev,
        optimizedRoute: flattenedRoute,
        tripSummary: data.tripSummary,
        loading: false,
        activeStep: 4
      }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error.message,
        loading: false
      }));
    }
  };


  const renderTripDetails = () => (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-2xl font-bold mb-6 flex items-center text-gray-900">
          <Calendar className="w-6 h-6 mr-2 text-gray-900" />
          Plan Your Trip
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-900">Starting City</label>
            <input
              type="text"
              value={state.startPoint}
              onChange={e => setState(prev => ({ ...prev, startPoint: e.target.value }))}
              className="w-full p-2 border rounded"
              placeholder="Enter city"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-900">Destination</label>
            <input
              type="text"
              value={state.destination}
              onChange={e => setState(prev => ({ ...prev, destination: e.target.value }))}
              className="w-full p-2 border rounded"
              placeholder="Enter city"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-900">Start Date</label>
            <input
              type="date"
              value={state.startDate}
              onChange={e => setState(prev => ({ ...prev, startDate: e.target.value }))}
              className="w-full p-2 border rounded"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-900">End Date</label>
            <input
              type="date"
              value={state.endDate}
              onChange={e => setState(prev => ({ ...prev, endDate: e.target.value }))}
              className="w-full p-2 border rounded"
            />
          </div>
        </div>

        <button
          onClick={() => {
            searchFlights();
            setState(prev => ({ ...prev, activeStep: 1 }));
          }}
          disabled={!state.startPoint || !state.destination || !state.startDate || !state.endDate}
          className="w-full mt-6 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400"
        >
          Search Flights
        </button>
      </div>
    </div>
  );

  const renderFlights = () => (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-2xl font-bold mb-6 flex items-center text-gray-900">
          <PlaneIcon className="w-6 h-6 mr-2 text-gray-900" />
          Select Your Flight
        </h2>

        {state.flights && state.flights.length > 0 ? (
          <div className="space-y-4">
            {state.flights.map(flight => (
              <div
                key={flight.id}
                onClick={() => setState(prev => ({ ...prev, selectedFlight: flight }))}
                className={`p-4 border rounded-lg cursor-pointer transition-all ${state.selectedFlight?.id === flight.id ? 'border-blue-500 bg-blue-50' : 'hover:border-blue-300'
                  }`}
              >
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-gray-900">
                      {flight.itineraries[0].segments[0].departure.iataCode} →
                      {flight.itineraries[0].segments[0].arrival.iataCode}
                    </p>
                    <p className="text-sm text-gray-600">
                      {new Date(flight.itineraries[0].segments[0].departure.at).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-blue-600">
                      {flight.price.total} {flight.price.currency}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500">No flights available. Please try again later.</p>
        )}

        <div className="flex justify-between mt-6">
          <button
            onClick={() => setState(prev => ({ ...prev, activeStep: 0 }))}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            Back
          </button>
          <button
            onClick={() => {
              searchHotels();
              setState(prev => ({ ...prev, activeStep: 2 }));
            }}
            disabled={!state.selectedFlight}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400"
          >
            Continue to Hotels
          </button>
        </div>
      </div>
    </div>
  );


  const renderHotels = () => (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-2xl font-bold mb-6 flex items-center text-gray-900">
          <Hotel className="w-6 h-6 mr-2 text-gray-900" />
          Select Your Hotel
        </h2>

        <div className="space-y-4">
          {state.hotels.map(hotel => (
            <div
              key={hotel.hotelId}
              className={`p-4 border rounded-lg cursor-pointer transition-all ${state.selectedHotel?.hotelId === hotel.hotelId ? 'border-blue-500 bg-blue-50' : 'hover:border-blue-300'
                }`}
              onClick={() => setState(prev => ({ ...prev, selectedHotel: hotel }))}
            >
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-lg text-gray-900">{hotel.name}</h3>
                  <p className="text-sm text-gray-600">
                    <MapPin className="w-4 h-4 inline mr-1" />
                    {hotel.address.cityName}
                  </p>
                </div>
                {state.hotelPrices[hotel.hotelId] && (
                  <div className="text-right">
                    <p className="text-2xl font-bold text-blue-600">
                      {state.hotelPrices[hotel.hotelId].price?.total}
                      {state.hotelPrices[hotel.hotelId].price?.currency}
                    </p>
                    <a
                      href={state.hotelPrices[hotel.hotelId].offers?.[0]?.self}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block mt-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
                    >
                      Book Now →
                    </a>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-between mt-6">
          <button
            onClick={() => setState(prev => ({ ...prev, activeStep: 1 }))}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            Back
          </button>
          <button
            onClick={() => setState(prev => ({ ...prev, activeStep: 3 }))}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Continue to Places
          </button>
        </div>
      </div>
    </div>
  );
  const renderPreferences = () => (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-2xl font-bold mb-6 flex items-center text-gray-900">
          <Navigation2 className="w-6 h-6 mr-2 text-gray-900" />
          Select Your Preferences
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {PREFERENCES.map(pref => (
            <div
              key={pref}
              onClick={() => {
                const newPreferences = state.preferences.includes(pref)
                  ? state.preferences.filter(p => p !== pref)
                  : [...state.preferences, pref];
                setState(prev => ({ ...prev, preferences: newPreferences }));
              }}
              className={`p-3 border rounded-lg cursor-pointer text-center text-gray-900 ${state.preferences.includes(pref)
                ? 'border-blue-500 bg-blue-50'
                : 'hover:border-blue-300'
                }`}
            >
              {pref}
            </div>
          ))}
        </div>

        <textarea
          placeholder="Any special requirements or preferences?"
          value={state.constraints}
          onChange={e => setState(prev => ({ ...prev, constraints: e.target.value }))}
          className="w-full mt-6 p-3 border rounded-lg"
          rows="3"
        />

        <div className="flex justify-between mt-6">
          <button
            onClick={() => setState(prev => ({ ...prev, activeStep: 2 }))}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            Back
          </button>
          <button
            onClick={handleGetSuggestedPlaces}
            disabled={state.preferences.length === 0}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400"
          >
            Get Suggested Places
          </button>
        </div>
      </div>
      {state.suggestedPlaces.map(place => (
        <div
          key={place.id}
          className={`p-4 border rounded-lg cursor-pointer ${state.selectedPlaces.includes(place) ? 'border-blue-500 bg-blue-50' : ''
            }`}
          onClick={() => {
            const newSelected = state.selectedPlaces.includes(place)
              ? state.selectedPlaces.filter(p => p.id !== place.id)
              : [...state.selectedPlaces, place];
            setState(prev => ({ ...prev, selectedPlaces: newSelected }));
          }}
        >
          <div className="flex justify-between items-center">
            <div>
              <h4 className="font-semibold text-gray-900">{place.name}</h4>
              <p className="text-sm text-gray-600">{place.description}</p>
            </div>
            <div className="text-sm text-gray-500">
              {place.rating} ★
            </div>
          </div>
        </div>
      ))}

      <div className="flex justify-end mt-6">
        <button
          onClick={handleOptimizeRoute}
          disabled={state.selectedPlaces.length === 0}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400"
        >
          Optimize Route
        </button>
      </div>
    </div>
    // </div>
  );

  const renderOptimizedRoute = () => (

    <div className="p-6">
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h2 className="text-2xl font-bold mb-6 text-gray-900">Your Travel Itinerary</h2>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-gray-600">
              {state.startDate} - {state.endDate}
            </p>
            <p className="text-lg font-medium mt-1">
              {state.destination}
            </p>
          </div>
          {state.selectedHotel && (
            <div className="text-right">
              <p className="text-sm text-gray-600">Accommodation</p>
              <p className="font-medium text-gray-900">{state.selectedHotel.name}</p>
            </div>
          )}
        </div>
      </div>

      {state.optimizedRoute.length > 0 ? (
        <RouteSection
          optimizedRoute={state.optimizedRoute}
          getTripDays={getTripDays}
          onRouteUpdate={handleRouteUpdate}
          destination={state.destination}
          onEditStop={handleEditStop}
        />
      ) : (
        <div className="text-center py-8 text-gray-600">
          No route data available. Please try optimizing again.
        </div>
      )}
    </div>
  );


  const renderCurrentStep = () => {
    switch (state.activeStep) {
      case 0:
        return renderTripDetails();
      case 1:
        return renderFlights();
      case 2:
        return renderHotels();
      case 3:
        return renderPreferences();
      case 4:
        return renderOptimizedRoute();
      default:
        return renderTripDetails();
    }
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {state.loading && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
        </div>
      )}

      {state.error && (
        <div className="fixed top-4 right-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {state.error}
        </div>
      )}

      <div className="max-w-7xl mx-auto">
        <div className="mb-6 p-4 bg-white shadow-sm">
          <div className="flex justify-center">
            {['Trip Details', 'Flights', 'Hotels', 'Places', 'Itinerary'].map((step, index) => (
              <div
                key={step}
                className={`flex items-center ${index !== 4 ? 'mr-4' : ''}`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center ${state.activeStep >= index ? 'bg-blue-600 text-white' : 'bg-gray-200'
                    }`}
                >
                  {index + 1}
                </div>
                <span className={`ml-2 ${state.activeStep >= index ? 'text-blue-600' : 'text-gray-500'}`}>
                  {step}
                </span>
                {index !== 4 && (
                  <div className="mx-2 w-16 h-0.5 bg-gray-200" />
                )}
              </div>
            ))}
          </div>
        </div>

        {renderCurrentStep()}
      </div>
    </div>
  );
};

export default TravelPlanner;
