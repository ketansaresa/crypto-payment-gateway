const paymentService = require('../services/paymentService');

class PaymentController {
    async createPaymentRequest(req, res) {
        try {
            const { clientId, amount } = req.body;
            
            if (!clientId || !amount) {
                return res.status(400).json({
                    success: false,
                    error: 'clientId and amount are required'
                });
            }

            if (isNaN(amount) || parseFloat(amount) <= 0) {
                return res.status(400).json({
                    success: false,
                    error: 'Amount must be a positive number'
                });
            }

            const paymentRequest = await paymentService.createPaymentRequest(
                clientId, 
                parseFloat(amount)
            );

            res.json({
                success: true,
                data: paymentRequest,
                message: 'Payment request created and transaction broadcast successfully'
            });

        } catch (error) {
            console.error('❌ Error creating payment request:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Internal server error'
            });
        }
    }

    async getPaymentStatus(req, res) {
        try {
            const { paymentId } = req.params;
            
            if (!paymentId) {
                return res.status(400).json({
                    success: false,
                    error: 'paymentId is required'
                });
            }

            const payment = await paymentService.getPaymentStatus(paymentId);
            
            if (!payment) {
                return res.status(404).json({
                    success: false,
                    error: 'Payment not found'
                });
            }

            res.json({
                success: true,
                data: payment
            });

        } catch (error) {
            console.error('❌ Error getting payment status:', error);
            res.status(500).json({
                success: false,
                error: 'Internal server error'
            });
        }
    }

    async getDemoClients(req, res) {
        try {
            const clients = await paymentService.getDemoClients();
            
            res.json({
                success: true,
                data: clients
            });

        } catch (error) {
            console.error('❌ Error getting demo clients:', error);
            res.status(500).json({
                success: false,
                error: 'Internal server error'
            });
        }
    }

    async getAllPayments(req, res) {
        try {
            const { limit = 50 } = req.query;
            const payments = await paymentService.getAllPayments(parseInt(limit));
            
            res.json({
                success: true,
                data: payments,
                count: payments.length
            });

        } catch (error) {
            console.error('❌ Error getting all payments:', error);
            res.status(500).json({
                success: false,
                error: 'Internal server error'
            });
        }
    }

    async getPendingPayments(req, res) {
        try {
            const payments = await paymentService.getPendingPayments();
            
            res.json({
                success: true,
                data: payments,
                count: payments.length
            });

        } catch (error) {
            console.error('❌ Error getting pending payments:', error);
            res.status(500).json({
                success: false,
                error: 'Internal server error'
            });
        }
    }

    async getClientBalance(req, res) {
        try {
            const { clientId } = req.params;
            
            if (!clientId) {
                return res.status(400).json({
                    success: false,
                    error: 'clientId is required'
                });
            }

            const balance = await paymentService.getClientBalance(clientId);
            
            res.json({
                success: true,
                data: balance
            });

        } catch (error) {
            console.error('❌ Error getting client balance:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Internal server error'
            });
        }
    }
}

module.exports = new PaymentController();