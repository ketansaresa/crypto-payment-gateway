const bitcoinService = require('./bitcoinService');
const paymentService = require('./paymentService');
const nodeCron = require('node-cron');

class TransactionMonitor {
    constructor(io) {
        this.io = io;
        this.processedTransactions = new Set();
        this.isMonitoring = false;
    }

    startMonitoring() {
        if (this.isMonitoring) {
            console.log('Transaction monitor is already running');
            return;
        }

        console.log('Starting transaction monitoring...');
        this.isMonitoring = true;

        // Check for transaction confirmations every 30 seconds
        nodeCron.schedule('*/30 * * * * *', this.checkTransactionConfirmations.bind(this));
        
        // Expire old payments every minute
        nodeCron.schedule('0 * * * * *', this.expirePayments.bind(this));

        // Initial check
        this.checkTransactionConfirmations();
        this.expirePayments();
    }

    async checkTransactionConfirmations() {
        if (!this.isMonitoring) return;

        try {
            console.log('Checking transaction confirmations...');
            const pendingPayments = await paymentService.getPendingPayments();
            
            for (let payment of pendingPayments) {
                if (!payment.transaction_hash) continue;

                try {
                    const txStatus = await bitcoinService.getTransactionStatus(payment.transaction_hash);
                    
                    if (txStatus) {
                        console.log(`Transaction ${payment.transaction_hash}:`, {
                            confirmations: txStatus.confirmations,
                            confirmed: txStatus.confirmations >= 1
                        });

                        if (txStatus.confirmations >= 1 && payment.status !== 'paid') {
                            // Transaction confirmed!
                            const updatedPayment = await paymentService.markPaymentAsPaid(
                                payment.payment_id,
                                payment.transaction_hash,
                                txStatus.confirmations
                            );

                            if (updatedPayment) {
                                // Send real-time update
                                this.io.emit('payment_update', {
                                    type: 'payment_confirmed',
                                    payment: updatedPayment,
                                    transaction: {
                                        txHash: payment.transaction_hash,
                                        confirmations: txStatus.confirmations,
                                        amount: payment.amount
                                    },
                                    timestamp: new Date().toISOString()
                                });

                                console.log(`Sent payment_confirmed event for: ${payment.payment_id}`);
                            }
                        }
                    }
                } catch (error) {
                    console.error(`Error checking transaction ${payment.transaction_hash}:`, error.message);
                }
            }
        } catch (error) {
            console.error('Error in checkTransactionConfirmations:', error);
        }
    }

    async expirePayments() {
        try {
            const expired = await paymentService.expireOldPayments();
            
            if (expired.length > 0) {
                console.log(`Expiring ${expired.length} payments`);
                
                for (let payment of expired) {
                    this.io.emit('payment_update', {
                        type: 'payment_expired',
                        payment: payment,
                        timestamp: new Date().toISOString()
                    });

                    console.log(`Sent payment_expired event for: ${payment.payment_id}`);
                }
            }
        } catch (error) {
            console.error('Error in expirePayments:', error);
        }
    }

    stopMonitoring() {
        this.isMonitoring = false;
        console.log('Transaction monitoring stopped');
    }
}

module.exports = TransactionMonitor;