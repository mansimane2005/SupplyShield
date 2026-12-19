import apiClient from './apiClient.js';

export const fetchPurchaseOrders = async ({
  page = 1,
  limit = 10,
  status = '',
  search = '',
} = {}) => {
  const params = { page, limit };
  if (status.trim()) params.status = status.trim().toUpperCase();
  if (search.trim()) params.search = search.trim();

  const response = await apiClient.get('/purchase-orders', { params });
  return response.data;
};

export const fetchPurchaseOrderById = async (id) => {
  const response = await apiClient.get(`/purchase-orders/${id}`);
  return response.data;
};

export const createPurchaseOrder = async (payload) => {
  const response = await apiClient.post('/purchase-orders', payload);
  return response.data;
};

export const updatePurchaseOrderStatus = async (id, status) => {
  const response = await apiClient.patch(`/purchase-orders/${id}/status`, { status });
  return response.data;
};
