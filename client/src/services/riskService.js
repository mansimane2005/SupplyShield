import apiClient from './apiClient.js';

export const fetchRisks = async ({ riskLevel = '', search = '' } = {}) => {
  const params = {};
  if (riskLevel.trim()) params.riskLevel = riskLevel.trim().toUpperCase();
  if (search.trim()) params.search = search.trim();

  const response = await apiClient.get('/risks', { params });
  return response.data;
};

export const fetchRiskSummary = async () => {
  const response = await apiClient.get('/risks/summary');
  return response.data;
};

export const fetchRiskByProductId = async (productId) => {
  const response = await apiClient.get(`/risks/${productId}`);
  return response.data;
};
