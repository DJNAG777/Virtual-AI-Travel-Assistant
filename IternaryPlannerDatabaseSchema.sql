-- Destinations table
create Database ItineraryPlanner;
use ItineraryPlanner;
CREATE TABLE destinations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    city VARCHAR(100) NOT NULL,
    country VARCHAR(100) NOT NULL,
    description TEXT,
    latitude DECIMAL(10,8),
    longitude DECIMAL(11,8)
);

-- Categories for activities/spots
CREATE TABLE categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL,
    description TEXT
);

-- Points of Interest (activities and spots)
CREATE TABLE points_of_interest (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(200) NOT NULL,
    category_id INT,
    destination_id INT,
    description TEXT,
    address TEXT,
    latitude DECIMAL(10,8),
    longitude DECIMAL(11,8),
    duration_minutes INT,
    price_range VARCHAR(20),
    opening_hours TEXT,
    rating DECIMAL(3,2),
    FOREIGN KEY (category_id) REFERENCES categories(id),
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
);

-- Hotels
CREATE TABLE hotels (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(200) NOT NULL,
    destination_id INT,
    address TEXT,
    latitude DECIMAL(10,8),
    longitude DECIMAL(11,8),
    price_range VARCHAR(20),
    rating DECIMAL(3,2),
    amenities TEXT,
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
);

-- Restaurants
CREATE TABLE restaurants (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(200) NOT NULL,
    destination_id INT,
    cuisine_type VARCHAR(100),
    price_range VARCHAR(20),
    address TEXT,
    latitude DECIMAL(10,8),
    longitude DECIMAL(11,8),
    rating DECIMAL(3,2),
    opening_hours TEXT,
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
);

-- Itineraries
CREATE TABLE itineraries (
    id INT PRIMARY KEY AUTO_INCREMENT,
    destination_id INT,
    start_date DATE,
    end_date DATE,
    preferences TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
);

-- Itinerary Details
CREATE TABLE itinerary_details (
    id INT PRIMARY KEY AUTO_INCREMENT,
    itinerary_id INT,
    day_number INT,
    poi_id INT,
    start_time TIME,
    end_time TIME,
    FOREIGN KEY (itinerary_id) REFERENCES itineraries(id),
    FOREIGN KEY (poi_id) REFERENCES points_of_interest(id)
);
select * from itinerary_details;
select * from itineraries;
select * from destinations;
-- First, insert base tables with no foreign keys
-- 1. Destinations
INSERT INTO destinations (city, country, description, latitude, longitude) VALUES
('Paris', 'France', 'The City of Light', 48.8566, 2.3522),
('Rome', 'Italy', 'The Eternal City', 41.9028, 12.4964),
('Tokyo', 'Japan', 'A mix of traditional and ultra-modern', 35.6762, 139.6503),
('New York', 'USA', 'The City That Never Sleeps', 40.7128, -74.0060),
('Barcelona', 'Spain', 'Capital of Catalonia', 41.3851, 2.1734);

-- 2. Categories
INSERT INTO categories (name, description) VALUES
('Museums', 'Cultural and historical exhibitions'),
('Landmarks', 'Famous monuments and architectural sites'),
('Parks', 'Green spaces and gardens'),
('Entertainment', 'Shows, theaters, and performances'),
('Shopping', 'Shopping districts and markets'),
('Historical', 'Historical sites and monuments'),
('Religious', 'Churches, temples, and religious sites'),
('Food & Drink', 'Food tours and local cuisine experiences');

-- 3. Points of Interest (requires destinations and categories)
INSERT INTO points_of_interest (name, category_id, destination_id, description, address, latitude, longitude, duration_minutes, price_range, opening_hours, rating) VALUES
-- Paris (destination_id = 1)
('Eiffel Tower', 2, 1, 'Iconic iron lattice tower', 'Champ de Mars, 5 Avenue Anatole France', 48.8584, 2.2945, 180, '$$$', '09:00-00:00', 4.8),
('Louvre Museum', 1, 1, 'World\'s largest art museum', 'Rue de Rivoli, 75001', 48.8606, 2.3376, 240, '$$', '09:00-18:00', 4.7),
('Notre-Dame Cathedral', 7, 1, 'Medieval Catholic cathedral', '6 Parvis Notre-Dame', 48.8530, 2.3499, 90, '$', '08:00-18:45', 4.7),
('Luxembourg Gardens', 3, 1, 'Beautiful public garden', '6e Arrondissement', 48.8462, 2.3372, 120, 'Free', '07:30-21:30', 4.6),
('Champs-Élysées', 5, 1, 'Famous shopping avenue', '8e Arrondissement', 48.8698, 2.3075, 180, '$$$$', '24/7', 4.5),
-- Rome (destination_id = 2)
('Colosseum', 2, 2, 'Ancient Roman amphitheater', 'Piazza del Colosseo', 41.8902, 12.4922, 180, '$$', '08:30-19:00', 4.8),
('Vatican Museums', 1, 2, 'Art museums in Vatican City', 'Viale Vaticano', 41.9067, 12.4526, 240, '$$', '09:00-18:00', 4.7);

-- 4. Hotels (requires destinations)
INSERT INTO hotels (name, destination_id, address, latitude, longitude, price_range, rating, amenities) VALUES
('Ritz Paris', 1, '15 Place Vendôme', 48.8683, 2.3282, '$$$$', 4.9, 'Spa, Pool, Restaurant, WiFi'),
('Citadines Les Halles', 1, '4 Rue des Innocents', 48.8629, 2.3472, '$$', 4.3, 'Kitchen, WiFi, Air Conditioning'),
('Ibis Paris Eiffel Tower', 1, '2 Rue Cambronne', 48.8486, 2.3000, '$', 4.0, 'WiFi, Restaurant, Bar');

-- 5. Restaurants (requires destinations)
INSERT INTO restaurants (name, destination_id, cuisine_type, price_range, address, latitude, longitude, rating, opening_hours) VALUES
('L\'Ami Louis', 1, 'French', '$$$', '32 Rue du Vertbois', 48.8657, 2.3590, 4.6, '12:00-14:30,19:00-23:00'),
('Le Chateaubriand', 1, 'Modern French', '$$$$', '129 Avenue Parmentier', 48.8674, 2.3742, 4.7, '19:00-23:00'),
('Bistrot Paul Bert', 1, 'French', '$$', '18 Rue Paul Bert', 48.8515, 2.3853, 4.5, '12:00-14:00,19:30-23:00'),
('L\'As du Fallafel', 1, 'Middle Eastern', '$', '34 Rue des Rosiers', 48.8570, 2.3592, 4.4, '11:00-23:00');

-- 6. Itineraries (requires destinations)
INSERT INTO itineraries (id, destination_id, start_date, end_date, preferences) VALUES
(1, 1, '2024-06-01', '2024-06-05', 'Museums,Landmarks,Food & Drink');

-- 7. Finally, Itinerary Details (requires both itineraries and points_of_interest)
INSERT INTO itinerary_details (itinerary_id, day_number, poi_id, start_time, end_time) VALUES
(1, 1, 1, '09:00:00', '12:00:00'),
(1, 1, 2, '14:00:00', '17:00:00'),
(1, 2, 3, '09:00:00', '11:00:00'),
(1, 2, 4, '13:00:00', '15:00:00');