import apiClient from './apiClient.js';

export const fetchAlerts = async ({
  page = 1,
  limit = 10,
  severity = '',
  alertType = '',
  isRead = '',
  search = '',
} = {}) => {
  const params = { page, limit };
  if (severity.trim()) params.severity = severity.trim().toUpperCase();
  if (alertType.trim()) params.alertType = alertType.trim().toUpperCase();
  if (isRead !== '') params.isRead = String(isRead);
  if (search.trim()) params.search = search.trim();

  const response = await apiClient.get('/alerts', { params });
  return response.data;
};

export const fetchAlertById = async (id) => {
  const response = await apiClient.get(`/alerts/${id}`);
  return response.data;
};

export const fetchAlertSummary = async () => {
  const response = await apiClient.get('/alerts/summary');
  return response.data;
};

export const evaluateAlerts = async () => {
  const response = await apiClient.post('/alerts/evaluate');
  return response.data;
};

export const markAlertAsRead = async (id) => {
  const response = await apiClient.patch(`/alerts/${id}/read`);
  return response.data;
};

export const dismissAlert = async (id) => {
  const response = await apiClient.patch(`/alerts/${id}/dismiss`);
  return response.data;
};

export const markAllAlertsAsRead = async () => {
  const response = await apiClient.patch('/alerts/read-all');
  return response.data;
};
