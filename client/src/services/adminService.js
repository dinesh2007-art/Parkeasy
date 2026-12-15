import api from './api';

export const getAdminStats = () => api.get('/admin/stats');
export const getAdminUsers = () => api.get('/admin/users');
export const getAdminSpots = () => api.get('/admin/spots');
export const getAdminReports = () => api.get('/admin/reports');
export const verifyAdminUser = (id, payload) => api.patch(`/admin/users/${id}/verify`, payload);
export const verifyAdminSpot = (id, payload) => api.patch(`/admin/spots/${id}/verify`, payload);
export const updateAdminReport = (id, payload) => api.patch(`/admin/reports/${id}`, payload);