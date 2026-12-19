import apiClient from './apiClient.js';

export const fetchProducts = async ({
  page = 1,
  limit = 10,
  search = '',
  category = '',
  sortBy = 'createdAt',
  sortOrder = 'desc',
} = {}) => {
  const params = { page, limit, sortBy, sortOrder };
  if (search.trim()) params.search = search.trim();
  if (category.trim()) params.category = category.trim();

  const response = await apiClient.get('/products', { params });
  return response.data;
};

export const fetchProductById = async (id) => {
  const response = await apiClient.get(`/products/${id}`);
  return response.data;
};

export const createProduct = async (payload) => {
  const response = await apiClient.post('/products', payload);
  return response.data;
};

export const updateProduct = async (id, payload) => {
  const response = await apiClient.put(`/products/${id}`, payload);
  return response.data;
};

export const deleteProduct = async (id) => {
  const response = await apiClient.delete(`/products/${id}`);
  return response.data;
};
