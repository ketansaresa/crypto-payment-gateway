import { io } from 'socket.io-client';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:3001';

export const socket = io(SOCKET_URL, {
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,
});

// Socket event handlers
socket.on('connect', () => {
  console.log('🔌 Connected to server via WebSocket');
});

socket.on('disconnect', (reason) => {
  console.log('🔌 Disconnected from server:', reason);
});

socket.on('connect_error', (error) => {
  console.error('❌ WebSocket connection error:', error);
});

socket.on('reconnect', (attemptNumber) => {
  console.log(`🔌 Reconnected to server after ${attemptNumber} attempts`);
});

socket.on('reconnect_attempt', (attemptNumber) => {
  console.log(`🔌 Attempting to reconnect (${attemptNumber})...`);
});

socket.on('reconnect_error', (error) => {
  console.error('❌ WebSocket reconnection error:', error);
});

socket.on('reconnect_failed', () => {
  console.error('❌ WebSocket reconnection failed');
});

export const setupSocket = (onPaymentUpdate) => {
  socket.on('payment_update', onPaymentUpdate);
  
  return () => {
    socket.off('payment_update', onPaymentUpdate);
  };
};

export const joinPaymentRoom = (paymentId) => {
  socket.emit('join_payment', paymentId);
};

export const leavePaymentRoom = (paymentId) => {
  socket.emit('leave_payment', paymentId);
};