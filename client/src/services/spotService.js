import api from './api';

export const getNearbySpots = (params) => api.get('/spots/nearby', { params });
export const getSpotById = (id, params) => api.get(`/spots/${id}`, { params });
export const getOwnerSpots = () => api.get('/spots/owner/mine');
export const createSpot = (payload) => api.post('/spots', payload);
export const updateSpot = (id, payload) => api.patch(`/spots/${id}`, payload);