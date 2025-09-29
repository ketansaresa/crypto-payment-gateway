import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
});

// Request interceptor for logging
api.interceptors.request.use(
  (config) => {
    console.log(`🚀 Making ${config.method?.toUpperCase()} request to: ${config.url}`);
    return config;
  },
  (error) => {
    console.error('❌ Request error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => {
    console.log(`✅ Response received: ${response.status}`);
    return response;
  },
  (error) => {
    console.error('❌ Response error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

export const createPaymentRequest = async (clientId, amount) => {
  const response = await api.post('/payment-request', { clientId, amount });
  return response.data.data;
};

export const getPaymentStatus = async (paymentId) => {
  const response = await api.get(`/payment-request/${paymentId}`);
  return response.data.data;
};

export const getDemoClients = async () => {
  const response = await api.get('/demo-clients');
  return response.data.data;
};

export const getAllPayments = async (limit = 50) => {
  const response = await api.get(`/payments?limit=${limit}`);
  return response.data.data;
};

export const getPendingPayments = async () => {
  const response = await api.get('/payments/pending');
  return response.data.data;
};

export const getClientBalance = async (clientId) => {
  const response = await api.get(`/client/${clientId}/balance`);
  return response.data.data;
};

export const healthCheck = async () => {
  const response = await api.get('/health');
  return response.data;
};