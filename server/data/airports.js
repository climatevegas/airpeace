// Built-in airport/city directory used for the search autocomplete.
// Used when Amadeus keys aren't configured, and always as a fast local cache.
// Shape matches what the client expects: code / city / name / country.

const AIRPORTS = [
  // ---- Nigeria ----
  { code: 'LOS', city: 'Lagos', name: 'Murtala Muhammed Intl', country: 'Nigeria' },
  { code: 'ABV', city: 'Abuja', name: 'Nnamdi Azikiwe Intl', country: 'Nigeria' },
  { code: 'PHC', city: 'Port Harcourt', name: 'Port Harcourt Intl', country: 'Nigeria' },
  { code: 'KAN', city: 'Kano', name: 'Mallam Aminu Kano Intl', country: 'Nigeria' },
  { code: 'ENU', city: 'Enugu', name: 'Akanu Ibiam Intl', country: 'Nigeria' },
  { code: 'IBA', city: 'Ibadan', name: 'Ibadan Airport', country: 'Nigeria' },
  { code: 'CBQ', city: 'Calabar', name: 'Margaret Ekpo Intl', country: 'Nigeria' },
  { code: 'UYO', city: 'Uyo', name: 'Victor Attah Intl', country: 'Nigeria' },
  { code: ' ben'.trim(), city: 'Benin City', name: 'Benin Airport', country: 'Nigeria' },
  { code: 'JOS', city: 'Jos', name: 'Yakubu Gowon Airport', country: 'Nigeria' },
  { code: 'MIU', city: 'Maiduguri', name: 'Maiduguri Intl', country: 'Nigeria' },
  { code: 'SKO', city: 'Sokoto', name: 'Sadiq Abubakar III Intl', country: 'Nigeria' },
  { code: 'ILR', city: 'Ilorin', name: 'Ilorin Intl', country: 'Nigeria' },
  { code: 'YOL', city: 'Yola', name: 'Yola Airport', country: 'Nigeria' },

  // ---- West & Central Africa ----
  { code: 'ACC', city: 'Accra', name: 'Kotoka Intl', country: 'Ghana' },
  { code: 'DKR', city: 'Dakar', name: 'Blaise Diagne Intl', country: 'Senegal' },
  { code: 'BKO', city: 'Bamako', name: 'Modibo Keita Intl', country: 'Mali' },
  { code: 'CKY', city: 'Conakry', name: 'Ahmed Sékou Touré Intl', country: 'Guinea' },
  { code: 'DLA', city: 'Douala', name: 'Douala Intl', country: 'Cameroon' },
  { code: 'NSI', city: 'Yaoundé', name: 'Yaoundé Nsimalen Intl', country: 'Cameroon' },
  { code: 'LBV', city: 'Libreville', name: 'Léon-Mba Intl', country: 'Gabon' },
  { code: 'BJL', city: 'Banjul', name: 'Banjul Intl', country: 'Gambia' },
  { code: 'FNA', city: 'Freetown', name: 'Lungi Intl', country: 'Sierra Leone' },
  { code: 'MLW', city: 'Monrovia', name: 'Roberts Intl', country: 'Liberia' },
  { code: 'OUA', city: 'Ouagadougou', name: 'Thomas Sankara Intl', country: 'Burkina Faso' },
  { code: 'ABJ', city: 'Abidjan', name: 'Félix-Houphouët-Boigny Intl', country: "Côte d'Ivoire" },
  { code: 'LFW', city: 'Lomé', name: 'Gnassingbé Eyadéma Intl', country: 'Togo' },
  { code: 'COO', city: 'Cotonou', name: 'Cadjehoun Airport', country: 'Benin' },
  { code: 'NIM', city: 'Niamey', name: 'Diori Hamani Intl', country: 'Niger' },
  { code: 'KMS', city: 'Kumasi', name: 'Prempeh I Intl', country: 'Ghana' },
  { code: 'TML', city: 'Tamale', name: 'Tamale Airport', country: 'Ghana' },
  { code: 'ZIG', city: 'Ziguinchor', name: 'Ziguinchor Airport', country: 'Senegal' },
  { code: 'NKC', city: 'Nouakchott', name: 'Oumtounsy Intl', country: 'Mauritania' },
  { code: 'BGF', city: 'Bangui', name: 'Bangui M\'Poko Intl', country: 'Central African Republic' },
  { code: 'NDJ', city: "N'Djamena", name: "N'Djamena Intl", country: 'Chad' },
  { code: 'SSG', city: 'Malabo', name: 'Malabo Intl', country: 'Equatorial Guinea' },
  { code: 'BZV', city: 'Brazzaville', name: 'Maya-Maya Airport', country: 'Congo' },
  { code: 'FIH', city: 'Kinshasa', name: 'N\'djili Airport', country: 'DR Congo' },
  { code: 'LAD', city: 'Luanda', name: 'Quatro de Fevereiro', country: 'Angola' },
  { code: 'MPM', city: 'Maputo', name: 'Maputo Intl', country: 'Mozambique' },
  { code: 'HRE', city: 'Harare', name: 'Robert Gabriel Mugabe Intl', country: 'Zimbabwe' },
  { code: 'LUN', city: 'Lusaka', name: 'Kenneth Kaunda Intl', country: 'Zambia' },
  { code: 'LLW', city: 'Lilongwe', name: 'Kamuzu Intl', country: 'Malawi' },
  { code: 'DAR', city: 'Dar es Salaam', name: 'Julius Nyerere Intl', country: 'Tanzania' },
  { code: 'NBO', city: 'Nairobi', name: 'Jomo Kenyatta Intl', country: 'Kenya' },
  { code: 'MBA', city: 'Mombasa', name: 'Moi Intl', country: 'Kenya' },
  { code: 'JNB', city: 'Johannesburg', name: 'O.R. Tambo Intl', country: 'South Africa' },
  { code: 'CPT', city: 'Cape Town', name: 'Cape Town Intl', country: 'South Africa' },
  { code: 'DUR', city: 'Durban', name: 'King Shaka Intl', country: 'South Africa' },
  { code: 'CAI', city: 'Cairo', name: 'Cairo Intl', country: 'Egypt' },
  { code: 'CMN', city: 'Casablanca', name: 'Mohammed V Intl', country: 'Morocco' },
  { code: 'RAK', city: 'Marrakesh', name: 'Menara Airport', country: 'Morocco' },
  { code: 'ALG', city: 'Algiers', name: 'Houari Boumediene', country: 'Algeria' },
  { code: 'TUN', city: 'Tunis', name: 'Carthage Airport', country: 'Tunisia' },
  { code: 'ADD', city: 'Addis Ababa', name: 'Bole Intl', country: 'Ethiopia' },

  // ---- Europe ----
  { code: 'LHR', city: 'London', name: 'Heathrow', country: 'United Kingdom' },
  { code: 'LGW', city: 'London', name: 'Gatwick', country: 'United Kingdom' },
  { code: 'MAN', city: 'Manchester', name: 'Manchester Airport', country: 'United Kingdom' },
  { code: 'CDG', city: 'Paris', name: 'Charles de Gaulle', country: 'France' },
  { code: 'ORY', city: 'Paris', name: 'Orly', country: 'France' },
  { code: 'AMS', city: 'Amsterdam', name: 'Schiphol', country: 'Netherlands' },
  { code: 'FRA', city: 'Frankfurt', name: 'Frankfurt Airport', country: 'Germany' },
  { code: 'MUC', city: 'Munich', name: 'Munich Airport', country: 'Germany' },
  { code: 'MAD', city: 'Madrid', name: 'Barajas', country: 'Spain' },
  { code: 'BCN', city: 'Barcelona', name: 'El Prat', country: 'Spain' },
  { code: 'FCO', city: 'Rome', name: 'Fiumicino', country: 'Italy' },
  { code: 'MXP', city: 'Milan', name: 'Malpensa', country: 'Italy' },
  { code: 'LIS', city: 'Lisbon', name: 'Humberto Delgado', country: 'Portugal' },
  { code: 'BRU', city: 'Brussels', name: 'Brussels Airport', country: 'Belgium' },
  { code: 'ZRH', city: 'Zurich', name: 'Zurich Airport', country: 'Switzerland' },
  { code: 'VIE', city: 'Vienna', name: 'Vienna Intl', country: 'Austria' },
  { code: 'IST', city: 'Istanbul', name: 'Istanbul Airport', country: 'Türkiye' },
  { code: 'DUB', city: 'Dublin', name: 'Dublin Airport', country: 'Ireland' },
  { code: 'CPH', city: 'Copenhagen', name: 'Kastrup', country: 'Denmark' },
  { code: 'ARN', city: 'Stockholm', name: 'Arlanda', country: 'Sweden' },
  { code: 'OSL', city: 'Oslo', name: 'Gardermoen', country: 'Norway' },
  { code: 'WAW', city: 'Warsaw', name: 'Chopin Airport', country: 'Poland' },
  { code: 'ATH', city: 'Athens', name: 'Eleftherios Venizelos', country: 'Greece' },

  // ---- Middle East & Asia ----
  { code: 'DXB', city: 'Dubai', name: 'Dubai Intl', country: 'UAE' },
  { code: 'AUH', city: 'Abu Dhabi', name: 'Zayed Intl', country: 'UAE' },
  { code: 'DOH', city: 'Doha', name: 'Hamad Intl', country: 'Qatar' },
  { code: 'JED', city: 'Jeddah', name: 'King Abdulaziz Intl', country: 'Saudi Arabia' },
  { code: 'RUH', city: 'Riyadh', name: 'King Khalid Intl', country: 'Saudi Arabia' },
  { code: 'TLV', city: 'Tel Aviv', name: 'Ben Gurion', country: 'Israel' },
  { code: 'BOM', city: 'Mumbai', name: 'Chhatrapati Shivaji', country: 'India' },
  { code: 'DEL', city: 'Delhi', name: 'Indira Gandhi Intl', country: 'India' },
  { code: 'BKK', city: 'Bangkok', name: 'Suvarnabhumi', country: 'Thailand' },
  { code: 'SIN', city: 'Singapore', name: 'Changi', country: 'Singapore' },
  { code: 'HKG', city: 'Hong Kong', name: 'Hong Kong Intl', country: 'Hong Kong' },
  { code: 'NRT', city: 'Tokyo', name: 'Narita', country: 'Japan' },
  { code: 'PEK', city: 'Beijing', name: 'Capital Intl', country: 'China' },
  { code: 'CAN', city: 'Guangzhou', name: 'Baiyun Intl', country: 'China' },

  // ---- Americas & Caribbean ----
  { code: 'JFK', city: 'New York', name: 'John F. Kennedy Intl', country: 'USA' },
  { code: 'EWR', city: 'Newark', name: 'Newark Liberty Intl', country: 'USA' },
  { code: 'IAD', city: 'Washington', name: 'Dulles Intl', country: 'USA' },
  { code: 'ATL', city: 'Atlanta', name: 'Hartsfield-Jackson', country: 'USA' },
  { code: 'ORD', city: 'Chicago', name: "O'Hare Intl", country: 'USA' },
  { code: 'IAH', city: 'Houston', name: 'George Bush Intercontinental', country: 'USA' },
  { code: 'MIA', city: 'Miami', name: 'Miami Intl', country: 'USA' },
  { code: 'LAX', city: 'Los Angeles', name: 'Los Angeles Intl', country: 'USA' },
  { code: 'YYZ', city: 'Toronto', name: 'Pearson Intl', country: 'Canada' },
  { code: 'ANU', city: 'Antigua', name: 'V.C. Bird Intl', country: 'Antigua & Barbuda' },
  { code: 'BGI', city: 'Bridgetown', name: 'Grantley Adams Intl', country: 'Barbados' },
  { code: 'KIN', city: 'Kingston', name: 'Norman Manley Intl', country: 'Jamaica' },
  { code: 'MBJ', city: 'Montego Bay', name: 'Sangster Intl', country: 'Jamaica' },
  { code: 'POS', city: 'Port of Spain', name: 'Piarco Intl', country: 'Trinidad & Tobago' },
  { code: 'GND', city: "St George's", name: 'Maurice Bishop Intl', country: 'Grenada' },
  { code: 'SKB', city: 'Basseterre', name: 'Robert L. Bradshaw Intl', country: 'St Kitts & Nevis' },
  { code: 'GEO', city: 'Georgetown', name: 'Cheddi Jagan Intl', country: 'Guyana' },
  { code: 'SDQ', city: 'Santo Domingo', name: 'Las Américas Intl', country: 'Dominican Republic' },
  { code: 'HAV', city: 'Havana', name: 'José Martí Intl', country: 'Cuba' },
  { code: 'MEX', city: 'Mexico City', name: 'Benito Juárez Intl', country: 'Mexico' },
  { code: 'GRU', city: 'São Paulo', name: 'Guarulhos Intl', country: 'Brazil' },
  { code: 'GIG', city: 'Rio de Janeiro', name: 'Galeão Intl', country: 'Brazil' },
  { code: 'EZE', city: 'Buenos Aires', name: 'Ezeiza Intl', country: 'Argentina' },
  { code: 'BOG', city: 'Bogotá', name: 'El Dorado Intl', country: 'Colombia' },
  { code: 'SYD', city: 'Sydney', name: 'Kingsford Smith', country: 'Australia' },
  { code: 'MEL', city: 'Melbourne', name: 'Tullamarine', country: 'Australia' },
  { code: 'AKL', city: 'Auckland', name: 'Auckland Airport', country: 'New Zealand' },
];

/** Filter by IATA code, city, airport name or country. */
const searchLocalAirports = (query) => {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const starts = [];
  const contains = [];
  for (const a of AIRPORTS) {
    const haystack = `${a.code} ${a.city} ${a.name} ${a.country}`.toLowerCase();
    if (a.code.toLowerCase().startsWith(q) || a.city.toLowerCase().startsWith(q)) starts.push(a);
    else if (haystack.includes(q)) contains.push(a);
  }
  return [...starts, ...contains];
};

module.exports = { AIRPORTS, searchLocalAirports };
