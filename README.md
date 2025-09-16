# AI Travel Assistant 🌎✈️![Screenshot 2025-01-07 133553](https://github.com/user-attachments/assets/b69e0d77-b14c-4ae0-a901-1e8622657b33)
![Screenshot 2025-01-07 133817](https://github.com/user-attachments/assets/ea634275-53a0-4944-9857-aeec0c348c5a)
![Screenshot 2025-01-07 134006](https://github.com/user-attachments/assets/0e4b3852-4a10-4504-b161-098b1dd3c0ee)
![Screenshot 2025-01-07 152847](https://github.com/user-attachments/assets/373d4793-4557-47db-9114-25bccca1ee2e)

An intelligent travel planning system that creates personalized itineraries using AI, with integrated flight and hotel booking capabilities.

## Features 🚀

- **AI-Powered Itinerary Generation**
  - Personalized travel recommendations using Google's Gemini LLM
  - Smart route optimization based on venue proximity and visit durations
  - Consideration for operating hours and optimal visit times

- **Travel Booking Integration**
  - Real-time flight search and booking via Amadeus API
  - Hotel recommendations with pricing and availability
  - Secure OAuth token management for API access

- **Intelligent Route Planning**
  - Geographic clustering and optimization
  - Visit duration predictions based on venue type
  - Dynamic reordering based on opening hours and travel times

- **Modern Tech Stack**
  - Frontend: React.js with Tailwind CSS
  - Backend: Node.js/Express
  - APIs: Google Gemini, Amadeus, Geocoding services

## Architecture 🏗️

### Frontend
- React.js for component-based UI
- Tailwind CSS for responsive design
- Lucide icons for modern UI elements
- Multi-step workflow for travel planning
- Interactive itinerary management

### Backend
- Express.js server with modular routing
- Request validation and sanitization
- Response compression
- In-memory caching
- Rate limiting for API calls
- Comprehensive error handling

### External Services
- Google Gemini API for AI recommendations
- Amadeus API for flight and hotel data
- Geocoding services for location data
- Maps integration for route visualization

## Getting Started 🏁

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn
- API keys for:
  - Google Gemini
  - Amadeus
  - Geocoding service

### Installation

1. Clone the repository
```bash
git clone https://github.com/yourusername/ai-travel-assistant.git
cd ai-travel-assistant
```

2. Install dependencies
```bash
# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

3. Configure environment variables
```bash
# Create .env file in server directory
GEMINI_API_KEY=your_gemini_api_key
AMADEUS_API_KEY=your_amadeus_api_key
AMADEUS_SECRET_KEY=your_amadeus_secret
GEOCODE_API_KEY=your_geocoding_api_key
```

4. Start the application
```bash
# Start backend server
cd server
npm run start

# Start frontend application
cd client
npm start
```

## API Endpoints 🛣️

### Travel Planning
- `POST /api/optimize-route` - Generate optimized travel itinerary
- `POST /api/get-suggested-places` - Get AI-powered place recommendations

### Travel Booking
- `POST /api/search-flights` - Search available flights
- `POST /api/search-hotels` - Search hotels in destination
- `POST /api/get-airport-codes` - Get IATA codes for airports

## Technical Features 🔧

- **Resilient API Integration**
  - Automatic token refresh
  - Request retry logic
  - Rate limiting
  - Error handling

- **Performance Optimization**
  - Response compression
  - In-memory caching
  - Request batching
  - Lazy loading

- **Security Measures**
  - Input validation
  - Data sanitization
  - API key management
  - Rate limiting

## Future Enhancements 🔮

- [ ] Add support for multiple destinations
- [ ] Implement user authentication
- [ ] Add trip history and favorites
- [ ] Integrate weather data
- [ ] Add budget tracking features
- [ ] Implement offline support
- [ ] Add trip sharing capabilities

## Contributing 🤝

Contributions are welcome! Please feel free to submit a Pull Request.

## Acknowledgments 🙏

- Google Gemini API for AI capabilities
- Amadeus API for travel data
- Geocode API for geocoordinates
- All contributors and supporters of the project
