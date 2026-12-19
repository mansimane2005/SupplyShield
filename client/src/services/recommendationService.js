import apiClient from './apiClient.js';

export const fetchRecommendations = async ({
  page = 1,
  limit = 10,
  search = '',
  riskLevel = '',
  sortBy = 'riskLevel',
  sortOrder = 'desc',
} = {}) => {
  const params = { page, limit, sortBy, sortOrder };
  if (search.trim()) params.search = search.trim();
  if (riskLevel.trim()) params.riskLevel = riskLevel.trim().toUpperCase();

  const response = await apiClient.get('/recommendations', { params });
  return response.data;
};

export const fetchRecommendationByProductId = async (productId) => {
  const response = await apiClient.get(`/recommendations/${productId}`);
  return response.data;
};
