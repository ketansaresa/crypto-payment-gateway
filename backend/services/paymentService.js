const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const bitcoinService = require('./bitcoinService');

class PaymentService {
    async createPaymentRequest(clientId, amount) {
        try {
            const paymentId = uuidv4();
            const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

            console.log(`Creating payment request:`, {
                clientId,
                amount: `${amount} BTC`,
                paymentId
            });

            // Get client wallet information
            const client = await this.getClientById(clientId);
            if (!client) {
                throw new Error(`Client not found: ${clientId}`);
            }

            // Check client balance
            const balance = await bitcoinService.getAddressBalance(client.address);
            if (!balance || balance.final_balance < amount) {
                throw new Error(`Insufficient balance. Available: ${balance?.final_balance || 0} BTC, Required: ${amount} BTC`);
            }

            console.log(`Client balance: ${balance.final_balance} BTC`);

            // Create and broadcast transaction using bitcoinjs-lib for signing
            const txResult = await bitcoinService.createAndBroadcastTransaction(
                client.wif,
                client.address,
                amount,
                paymentId
            );

            if (!txResult || !txResult.tx) {
                throw new Error('Failed to create transaction');
            }

            // Store payment request in database
            const query = `
                INSERT INTO payment_requests 
                (client_id, amount, payment_id, expires_at, status, 
                 transaction_hash, from_address, to_address, client_wif, client_address)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                RETURNING *
            `;
            
            const result = await db.query(query, [
                clientId, 
                amount, 
                paymentId, 
                expiresAt,
                'pending', // Initial status
                txResult.tx.hash,
                client.address,
                process.env.WALLET_ADDRESS,
                client.wif,
                client.address
            ]);

            console.log(`Payment request created and transaction broadcast: ${paymentId}`);
            return result.rows[0];

        } catch (error) {
            console.error('Error creating payment request:', error);
            
            // If transaction fails, we can still create a pending payment record
            // This allows users to retry or see the error
            try {
                const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
                const query = `
                    INSERT INTO payment_requests 
                    (client_id, amount, payment_id, expires_at, status, 
                     from_address, to_address, client_wif, client_address)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                    RETURNING *
                `;
                
                const client = await this.getClientById(clientId);
                const failedResult = await db.query(query, [
                    clientId, 
                    amount, 
                    uuidv4(), 
                    expiresAt,
                    'failed',
                    client?.address,
                    process.env.WALLET_ADDRESS,
                    client?.wif,
                    client?.address
                ]);

                console.log(`Created failed payment record: ${failedResult.rows[0].payment_id}`);
            } catch (dbError) {
                console.error('Error creating failed payment record:', dbError);
            }
            
            throw error;
        }
    }

    // ... rest of the methods remain the same as previous version
    async getClientById(clientId) {
        try {
            const query = 'SELECT * FROM demo_clients WHERE id = $1';
            const result = await db.query(query, [clientId]);
            return result.rows[0];
        } catch (error) {
            console.error('❌ Error getting client:', error);
            throw error;
        }
    }

    async findPaymentByPaymentId(paymentId) {
        try {
            const query = 'SELECT * FROM payment_requests WHERE payment_id = $1';
            const result = await db.query(query, [paymentId]);
            return result.rows[0];
        } catch (error) {
            console.error('❌ Error finding payment:', error);
            throw error;
        }
    }

    async markPaymentAsPaid(paymentId, txHash, confirmations = 0) {
        try {
            const query = `
                UPDATE payment_requests 
                SET status = 'paid', 
                    transaction_hash = $2,
                    confirmed_at = NOW()
                WHERE payment_id = $1
                RETURNING *
            `;
            
            const result = await db.query(query, [paymentId, txHash]);
            
            if (result.rows.length > 0) {
                console.log(`✅ Payment marked as paid: ${paymentId}`);
                console.log(`   Transaction: ${txHash}`);
                console.log(`   Confirmations: ${confirmations}`);
            }
            
            return result.rows[0];
        } catch (error) {
            console.error('❌ Error marking payment as paid:', error);
            throw error;
        }
    }

    async markPaymentAsFailed(paymentId, errorMessage) {
        try {
            const query = `
                UPDATE payment_requests 
                SET status = 'failed'
                WHERE payment_id = $1
                RETURNING *
            `;
            
            const result = await db.query(query, [paymentId]);
            console.log(`❌ Payment marked as failed: ${paymentId} - ${errorMessage}`);
            return result.rows[0];
        } catch (error) {
            console.error('❌ Error marking payment as failed:', error);
            throw error;
        }
    }

    async expireOldPayments() {
        try {
            const query = `
                UPDATE payment_requests 
                SET status = 'expired'
                WHERE status = 'pending' AND expires_at < NOW()
                RETURNING *
            `;
            
            const result = await db.query(query);
            
            if (result.rows.length > 0) {
                console.log(`⏰ Expired ${result.rows.length} old payments`);
            }
            
            return result.rows;
        } catch (error) {
            console.error('❌ Error expiring old payments:', error);
            throw error;
        }
    }

    async getPendingPayments() {
        try {
            const query = `
                SELECT * FROM payment_requests 
                WHERE status = 'pending' AND expires_at > NOW()
                ORDER BY created_at DESC
            `;
            
            const result = await db.query(query);
            return result.rows;
        } catch (error) {
            console.error('❌ Error getting pending payments:', error);
            throw error;
        }
    }

    async getDemoClients() {
        try {
            const query = 'SELECT id, name, description, address FROM demo_clients ORDER BY name';
            const result = await db.query(query);
            return result.rows;
        } catch (error) {
            console.error('❌ Error getting demo clients:', error);
            throw error;
        }
    }

    async getAllPayments(limit = 50) {
        try {
            const query = `
                SELECT * FROM payment_requests 
                ORDER BY created_at DESC 
                LIMIT $1
            `;
            const result = await db.query(query, [limit]);
            return result.rows;
        } catch (error) {
            console.error('❌ Error getting all payments:', error);
            throw error;
        }
    }

    async getPaymentStatus(paymentId) {
        try {
            const query = 'SELECT * FROM payment_requests WHERE payment_id = $1';
            const result = await db.query(query, [paymentId]);
            return result.rows[0];
        } catch (error) {
            console.error('❌ Error getting payment status:', error);
            throw error;
        }
    }

    async getClientBalance(clientId) {
        try {
            const client = await this.getClientById(clientId);
            if (!client) {
                throw new Error('Client not found');
            }
            return await bitcoinService.getAddressBalance(client.address);
        } catch (error) {
            console.error('❌ Error getting client balance:', error);
            throw error;
        }
    }
}

module.exports = new PaymentService();