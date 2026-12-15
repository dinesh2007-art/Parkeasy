import api from './api';

export const createBooking = (payload) => api.post('/bookings', payload);
export const getDriverBookings = () => api.get('/bookings/driver');
export const getOwnerBookings = () => api.get('/bookings/owner');
export const cancelBooking = (id) => api.patch(`/bookings/${id}/cancel`);
export const verifyBookingQr = (payload) => api.post('/bookings/verify-qr', payload);
export const submitReview = (payload) => api.post('/reviews', payload);
export const submitReport = (payload) => api.post('/reviews/reports', payload);