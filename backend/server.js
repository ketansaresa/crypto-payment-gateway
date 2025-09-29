const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
require('dotenv').config();

const paymentController = require('./controllers/paymentController');
const TransactionMonitor = require('./services/transactionMonitor');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.get('/api/health', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Crypto Payment Gateway API is running!',
    timestamp: new Date().toISOString()
  });
});

app.post('/api/payment-request', paymentController.createPaymentRequest);
app.get('/api/payment-request/:paymentId', paymentController.getPaymentStatus);
app.get('/api/demo-clients', paymentController.getDemoClients);
app.get('/api/payments', paymentController.getAllPayments);
app.get('/api/payments/pending', paymentController.getPendingPayments);
app.get('/api/client/:clientId/balance', paymentController.getClientBalance);

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log(`New client connected: ${socket.id}`);
  
  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });

  socket.on('join_payment', (paymentId) => {
    socket.join(paymentId);
    console.log(`Client ${socket.id} joined payment room: ${paymentId}`);
  });

  socket.on('leave_payment', (paymentId) => {
    socket.leave(paymentId);
    console.log(`Client ${socket.id} left payment room: ${paymentId}`);
  });
});

// Initialize transaction monitor
const transactionMonitor = new TransactionMonitor(io);

// Start server
const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log('Crypto Payment Gateway Server Started');
  console.log(`Port: ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV}`);
  console.log(`Frontend URL: ${process.env.FRONTEND_URL}`);
  console.log(`Wallet Address: ${process.env.WALLET_ADDRESS}`);
  console.log('');

  // Start transaction monitoring after server is running
  setTimeout(() => {
    transactionMonitor.startMonitoring();
  }, 2000);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down server gracefully...');
  transactionMonitor.stopMonitoring();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

module.exports = { app, io };