// Mock flight data for the Airpeace demo.
// In production this would be replaced by a database / GDS feed (Amadeus, etc.)

const flights = [
  { id: 'P4-1001', flightNumber: 'P4 1001', origin: 'JFK', destination: 'LHR', departureTime: '19:45', arrivalTime: '07:30', durationMinutes: 435, price: 649, seatsLeft: 12, cabin: 'Economy' },
  { id: 'P4-1002', flightNumber: 'P4 1002', origin: 'JFK', destination: 'LHR', departureTime: '22:15', arrivalTime: '10:05', durationMinutes: 470, price: 712, seatsLeft: 7, cabin: 'Economy' },
  { id: 'P4-1003', flightNumber: 'P4 1003', origin: 'LHR', destination: 'JFK', departureTime: '11:00', arrivalTime: '14:20', durationMinutes: 440, price: 622, seatsLeft: 23, cabin: 'Economy' },
  { id: 'P4-1004', flightNumber: 'P4 1004', origin: 'LHR', destination: 'JFK', departureTime: '13:40', arrivalTime: '16:55', durationMinutes: 435, price: 688, seatsLeft: 5, cabin: 'Economy' },
  { id: 'P4-2001', flightNumber: 'P4 2001', origin: 'JFK', destination: 'LOS', departureTime: '18:30', arrivalTime: '08:15', durationMinutes: 645, price: 899, seatsLeft: 18, cabin: 'Economy' },
  { id: 'P4-2002', flightNumber: 'P4 2002', origin: 'JFK', destination: 'LOS', departureTime: '23:50', arrivalTime: '13:40', durationMinutes: 650, price: 945, seatsLeft: 9, cabin: 'Economy' },
  { id: 'P4-2003', flightNumber: 'P4 2003', origin: 'LOS', destination: 'JFK', departureTime: '09:20', arrivalTime: '15:10', durationMinutes: 650, price: 875, seatsLeft: 31, cabin: 'Economy' },
  { id: 'P4-2004', flightNumber: 'P4 2004', origin: 'LOS', destination: 'JFK', departureTime: '14:05', arrivalTime: '19:55', durationMinutes: 650, price: 910, seatsLeft: 14, cabin: 'Economy' },
  { id: 'P4-3001', flightNumber: 'P4 3001', origin: 'LHR', destination: 'LOS', departureTime: '20:10', arrivalTime: '05:35', durationMinutes: 405, price: 548, seatsLeft: 27, cabin: 'Economy' },
  { id: 'P4-3002', flightNumber: 'P4 3002', origin: 'LOS', destination: 'LHR', departureTime: '23:45', arrivalTime: '05:20', durationMinutes: 395, price: 560, seatsLeft: 11, cabin: 'Economy' },
  { id: 'P4-4001', flightNumber: 'P4 4001', origin: 'LOS', destination: 'ABV', departureTime: '07:00', arrivalTime: '08:30', durationMinutes: 90, price: 95, seatsLeft: 44, cabin: 'Economy' },
  { id: 'P4-4002', flightNumber: 'P4 4002', origin: 'ABV', destination: 'LOS', departureTime: '17:30', arrivalTime: '19:00', durationMinutes: 90, price: 99, seatsLeft: 38, cabin: 'Economy' },
  { id: 'P4-4003', flightNumber: 'P4 4003', origin: 'LOS', destination: 'PHC', departureTime: '06:45', arrivalTime: '07:55', durationMinutes: 70, price: 78, seatsLeft: 52, cabin: 'Economy' },
  { id: 'P4-4004', flightNumber: 'P4 4004', origin: 'PHC', destination: 'LOS', departureTime: '18:15', arrivalTime: '19:25', durationMinutes: 70, price: 82, seatsLeft: 47, cabin: 'Economy' }
];

/**
 * All flights for a given route (mock data has one direction per pair).
 */
const queryFlights = ({ origin, destination }) =>
  flights.filter((f) => f.origin === origin && f.destination === destination);

/**
 * Look up a single flight by its ID (used when creating the payment intent).
 */
const getFlightById = (id) =>
  flights.find((f) => f.id === String(id || '').toUpperCase()) || null;

module.exports = { flights, queryFlights, getFlightById };
