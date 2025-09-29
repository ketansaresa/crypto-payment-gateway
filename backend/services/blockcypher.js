const axios = require('axios');
require('dotenv').config();

class BlockCypherService {
    constructor() {
        this.apiKey = process.env.BLOCKCYPHER_API_KEY;
        this.token = process.env.BLOCKCYPHER_TOKEN;
        this.baseURL = 'https://api.blockcypher.com/v1/btc/test3';
        this.walletAddress = process.env.WALLET_ADDRESS;
    }

    async getWalletTransactions() {
        try {
            console.log(`Checking transactions for address: ${this.walletAddress}`);
            
            const url = `${this.baseURL}/addrs/${this.walletAddress}/full?limit=50&token=${this.token}`;
            const response = await axios.get(url);
            
            console.log(`Found ${response.data.txs?.length || 0} transactions`);
            return response.data;
        } catch (error) {
            console.error('Error fetching transactions from BlockCypher:', error.message);
            if (error.response) {
                console.error('BlockCypher response:', error.response.data);
            }
            return null;
        }
    }

    extractPaymentIdFromTransaction(tx) {
        try {
            // Check inputs for OP_RETURN data (some wallets put it in inputs)
            for (let input of tx.inputs || []) {
                if (input.script_type === 'null-data' && input.data_hex) {
                    const paymentId = this.hexToString(input.data_hex);
                    if (this.isValidUUID(paymentId)) {
                        console.log(`Found Payment ID in input: ${paymentId}`);
                        return paymentId;
                    }
                }
            }

            // Check outputs for OP_RETURN data
            for (let output of tx.outputs || []) {
                if (output.script_type === 'null-data' && output.data_hex) {
                    const paymentId = this.hexToString(output.data_hex);
                    if (this.isValidUUID(paymentId)) {
                        console.log(`Found Payment ID in output: ${paymentId}`);
                        return paymentId;
                    }
                }
                
                // Some transactions might have the payment ID in the first output's data
                if (output.data_hex) {
                    const paymentId = this.hexToString(output.data_hex);
                    if (this.isValidUUID(paymentId)) {
                        console.log(`Found Payment ID in output data: ${paymentId}`);
                        return paymentId;
                    }
                }
            }

            return null;
        } catch (error) {
            console.error('Error extracting payment ID:', error);
            return null;
        }
    }

    hexToString(hex) {
        try {
            let str = '';
            for (let i = 0; i < hex.length; i += 2) {
                str += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
            }
            return str.replace(/\0/g, '').trim();
        } catch (error) {
            console.error('Error converting hex to string:', error);
            return '';
        }
    }

    isValidUUID(str) {
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        return uuidRegex.test(str);
    }

    async monitorTransactions() {
        try {
            const walletData = await this.getWalletTransactions();
            if (!walletData || !walletData.txs) {
                return [];
            }

            const newTransactions = [];
            console.log(`Processing ${walletData.txs.length} transactions...`);

            for (let tx of walletData.txs) {
                // Check if transaction has at least 1 confirmation
                if (tx.confirmations >= 1) {
                    const paymentId = this.extractPaymentIdFromTransaction(tx);
                    
                    if (paymentId) {
                        // Calculate actual amount sent to our wallet
                        const amount = this.calculateReceivedAmount(tx, this.walletAddress);
                        
                        if (amount > 0) {
                            const transactionData = {
                                paymentId,
                                txHash: tx.hash,
                                amount: amount,
                                confirmations: tx.confirmations,
                                fromAddress: tx.inputs[0]?.addresses?.[0] || 'Unknown',
                                receivedAt: new Date(tx.received),
                                blockHeight: tx.block_height
                            };

                            console.log(`Found valid transaction:`, {
                                paymentId,
                                amount: `${amount} BTC`,
                                from: transactionData.fromAddress,
                                confirmations: tx.confirmations
                            });

                            newTransactions.push(transactionData);
                        }
                    }
                }
            }

            console.log(`Found ${newTransactions.length} new valid transactions`);
            return newTransactions;
        } catch (error) {
            console.error('Error in monitorTransactions:', error);
            return [];
        }
    }

    calculateReceivedAmount(tx, targetAddress) {
        try {
            let totalReceived = 0;
            
            for (let output of tx.outputs || []) {
                if (output.addresses && output.addresses.includes(targetAddress)) {
                    totalReceived += this.satoshisToBTC(output.value);
                }
            }
            
            return totalReceived;
        } catch (error) {
            console.error('Error calculating received amount:', error);
            return 0;
        }
    }

    satoshisToBTC(satoshis) {
        return satoshis / 100000000;
    }

    BTCToSatoshis(btc) {
        return Math.round(btc * 100000000);
    }
}

module.exports = new BlockCypherService();