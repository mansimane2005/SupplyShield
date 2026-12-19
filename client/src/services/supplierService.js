import apiClient from './apiClient.js';

export const fetchSuppliers = async ({
  page = 1,
  limit = 10,
  search = '',
  category = '',
  reliabilityTier = '',
  sortBy = 'createdAt',
  sortOrder = 'desc',
} = {}) => {
  const params = { page, limit, sortBy, sortOrder };
  if (search.trim()) params.search = search.trim();
  if (category.trim()) params.category = category.trim();
  if (reliabilityTier.trim()) params.reliabilityTier = reliabilityTier.trim();

  const response = await apiClient.get('/suppliers', { params });
  return response.data;
};

export const fetchSupplierById = async (id) => {
  const response = await apiClient.get(`/suppliers/${id}`);
  return response.data;
};

export const createSupplier = async (payload) => {
  const response = await apiClient.post('/suppliers', payload);
  return response.data;
};

export const updateSupplier = async (id, payload) => {
  const response = await apiClient.put(`/suppliers/${id}`, payload);
  return response.data;
};

export const deleteSupplier = async (id) => {
  const response = await apiClient.delete(`/suppliers/${id}`);
  return response.data;
};
