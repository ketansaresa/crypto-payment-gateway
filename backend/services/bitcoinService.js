const axios = require('axios');
const bitcoin = require('bitcoinjs-lib');
const { ECPairFactory } = require('ecpair');
const ecc = require('tiny-secp256k1');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

// Initialize ECPair with the secp256k1 curve implementation
const ECPair = ECPairFactory(ecc);

// Bitcoin testnet network
const TESTNET = bitcoin.networks.testnet;

class BitcoinService {
    constructor() {
        this.apiKey = process.env.BLOCKCYPHER_API_KEY;
        this.token = process.env.BLOCKCYPHER_TOKEN;
        this.baseURL = 'https://api.blockcypher.com/v1/btc/test3';
        this.receivingWallet = process.env.WALLET_ADDRESS;
    }

    async createAndBroadcastTransaction(clientWIF, clientAddress, amount, paymentId) {
        try {
            console.log(`🔄 Creating transaction for payment: ${paymentId}`);
            console.log(`   From: ${clientAddress}`);
            console.log(`   To: ${this.receivingWallet}`);
            console.log(`   Amount: ${amount} BTC`);

            // Step 1: Create new transaction skeleton using BlockCypher
            const txSkeleton = await this.createTransactionSkeleton(
                clientAddress, 
                this.receivingWallet, 
                amount, 
                paymentId
            );

            if (!txSkeleton) {
                throw new Error('Failed to create transaction skeleton');
            }

            // Step 2: Sign the transaction locally using bitcoinjs-lib
            const signedTx = await this.signTransactionLocally(txSkeleton, clientWIF, paymentId);

            // Step 3: Broadcast the transaction
            const broadcastResult = await this.broadcastTransaction(signedTx);

            console.log(`✅ Transaction created and broadcast: ${broadcastResult.tx.hash}`);
            return broadcastResult;

        } catch (error) {
            console.error('❌ Error creating/broadcasting transaction:', error.message);
            if (error.response) {
                console.error('BlockCypher API error:', error.response.data);
            }
            throw error;
        }
    }

    async createTransactionSkeleton(fromAddress, toAddress, amount, paymentId) {
        try {
            // Convert BTC to satoshis
            const satoshis = this.BTCToSatoshis(amount);
            
            // Get unspent outputs for the fromAddress
            const utxos = await this.getUnspentOutputs(fromAddress);
            
            if (!utxos || utxos.length === 0) {
                throw new Error(`No unspent outputs found for address: ${fromAddress}`);
            }

            // Calculate total available balance
            const totalAvailable = utxos.reduce((sum, utxo) => sum + utxo.value, 0);
            
            if (totalAvailable < satoshis) {
                throw new Error(`Insufficient balance. Available: ${this.satoshisToBTC(totalAvailable)} BTC, Required: ${amount} BTC`);
            }

            // Create transaction inputs for BlockCypher
            const inputs = utxos.map(utxo => ({
                addresses: [fromAddress],
                transaction_hash: utxo.tx_hash,
                output_index: utxo.tx_output_n,
                value: utxo.value
            }));

            // Create transaction outputs
            const outputs = [
                {
                    addresses: [toAddress],
                    value: satoshis
                }
            ];

            // Add OP_RETURN output with payment ID
            const opReturnOutput = this.createOpReturnOutput(paymentId);
            outputs.push(opReturnOutput);

            const txData = {
                inputs: inputs,
                outputs: outputs
            };

            console.log(`📝 Creating transaction skeleton with BlockCypher:`, {
                inputs: inputs.length,
                outputs: outputs.length,
                amount: `${amount} BTC (${satoshis} satoshis)`
            });

            // Use BlockCypher to create the proper transaction skeleton with fees
            const newTxUrl = `${this.baseURL}/txs/new?token=${this.token}`;
            const response = await axios.post(newTxUrl, txData);
            
            if (response.data.errors && response.data.errors.length > 0) {
                throw new Error(`BlockCypher error: ${JSON.stringify(response.data.errors)}`);
            }

            console.log('✅ Transaction skeleton created by BlockCypher');
            return response.data;

        } catch (error) {
            console.error('❌ Error creating transaction skeleton:', error.message);
            if (error.response?.data) {
                console.error('BlockCypher error details:', error.response.data);
            }
            throw error;
        }
    }

    async signTransactionLocally(txSkeleton, privateKeyWIF, paymentId) {
        try {
            console.log('🔐 Signing transaction locally with bitcoinjs-lib...');

            // Import private key from WIF using the correct modern API
            const keyPair = ECPair.fromWIF(privateKeyWIF, TESTNET);
            
            // Convert the tosign fields from hex to buffers
            const signatures = txSkeleton.tosign.map((toSignHex, index) => {
                try {
                    // Convert hex to buffer
                    const toSignBuffer = Buffer.from(toSignHex, 'hex');
                    
                    // Sign the transaction
                    const signature = keyPair.sign(toSignBuffer);

                    // Encode to DER with hash type, then drop the last byte (hash type)
                    const derWithHashType = bitcoin.script.signature.encode(
                        Buffer.from(signature),
                        bitcoin.Transaction.SIGHASH_ALL
                    );
                    const derSignature = derWithHashType.slice(0, derWithHashType.length - 1);

                    // Return DER hex without hashtype byte (as BlockCypher expects)
                    return derSignature.toString('hex');
                } catch (signError) {
                    console.error(`❌ Error signing input ${index}:`, signError);
                    throw signError;
                }
            });

            // Get the public key in compressed format as hex
            const publicKey = Buffer.from(keyPair.publicKey).toString('hex');

            // Create the signed transaction object for BlockCypher
            const signedTx = {
                tx: txSkeleton.tx,
                tosign: txSkeleton.tosign,
                signatures: signatures,
                pubkeys: Array(txSkeleton.tosign.length).fill(publicKey)
            };

            console.log('✅ Transaction signed locally');
            console.log(`   Public Key: ${publicKey.substring(0, 20)}...`);
            console.log(`   Signatures: ${signatures.length}`);

            return signedTx;

        } catch (error) {
            console.error('❌ Error signing transaction locally:', error.message);
            throw error;
        }
    }

    async broadcastTransaction(signedTx) {
        try {
            console.log('📡 Broadcasting transaction to BlockCypher...');

            const broadcastUrl = `${this.baseURL}/txs/send?token=${this.token}`;
            const response = await axios.post(broadcastUrl, signedTx);
            
            if (response.data.errors && response.data.errors.length > 0) {
                throw new Error(`Broadcast error: ${JSON.stringify(response.data.errors)}`);
            }

            console.log('✅ Transaction broadcast successfully');
            console.log(`   Transaction Hash: ${response.data.tx.hash}`);
            console.log(`   Fees: ${response.data.tx.fees} satoshis`);

            return response.data;

        } catch (error) {
            console.error('❌ Error broadcasting transaction:', error.message);
            if (error.response?.data) {
                console.error('Broadcast error details:', error.response.data);
            }
            throw error;
        }
    }

    createOpReturnOutput(paymentId) {
        try {
            // Convert payment ID to buffer
            const paymentIdBuffer = Buffer.from(paymentId, 'utf8');
            
            // Create a simple script for OP_RETURN
            // OP_RETURN (0x6a) followed by data length and data
            const script = [
                '6a', // OP_RETURN
                Buffer.from([paymentIdBuffer.length]).toString('hex'), // Push data length
                paymentIdBuffer.toString('hex') // The actual data
            ].join('');

            return {
                script_type: "null-data",
                value: 0,
                script: script
            };
        } catch (error) {
            console.error('❌ Error creating OP_RETURN output:', error);
            throw error;
        }
    }

    async getUnspentOutputs(address) {
        try {
            const url = `${this.baseURL}/addrs/${address}?unspentOnly=true&token=${this.token}`;
            const response = await axios.get(url);
            
            return response.data.txrefs || [];
        } catch (error) {
            console.error(`❌ Error getting unspent outputs for ${address}:`, error.message);
            return [];
        }
    }

    async getTransactionStatus(txHash) {
        try {
            const url = `${this.baseURL}/txs/${txHash}?token=${this.token}`;
            const response = await axios.get(url);
            return response.data;
        } catch (error) {
            console.error(`❌ Error getting transaction status for ${txHash}:`, error.message);
            return null;
        }
    }

    async getAddressBalance(address) {
        try {
            const url = `${this.baseURL}/addrs/${address}/balance?token=${this.token}`;
            const response = await axios.get(url);
            return {
                address: address,
                balance: this.satoshisToBTC(response.data.balance),
                unconfirmed_balance: this.satoshisToBTC(response.data.unconfirmed_balance),
                final_balance: this.satoshisToBTC(response.data.final_balance)
            };
        } catch (error) {
            console.error(`❌ Error getting balance for ${address}:`, error.message);
            return null;
        }
    }

    async getAddressDetails(address) {
        try {
            const url = `${this.baseURL}/addrs/${address}?token=${this.token}`;
            const response = await axios.get(url);
            return response.data;
        } catch (error) {
            console.error(`❌ Error getting address details for ${address}:`, error.message);
            return null;
        }
    }

    // Helper function to generate a new testnet address (for development)
    generateNewAddress() {
        const keyPair = ECPair.makeRandom({ network: TESTNET });
        const { address } = bitcoin.payments.p2pkh({ 
            pubkey: keyPair.publicKey, 
            network: TESTNET 
        });

        return {
            privateKey: keyPair.privateKey.toString('hex'),
            publicKey: keyPair.publicKey.toString('hex'),
            address: address,
            wif: keyPair.toWIF()
        };
    }

    // Validate a Bitcoin address
    validateAddress(address) {
        try {
            bitcoin.address.toOutputScript(address, TESTNET);
            return true;
        } catch (error) {
            return false;
        }
    }

    // Convert between formats
    wifToPrivateKey(wif) {
        try {
            const keyPair = ECPair.fromWIF(wif, TESTNET);
            return keyPair.privateKey.toString('hex');
        } catch (error) {
            console.error('❌ Error converting WIF to private key:', error);
            return null;
        }
    }

    BTCToSatoshis(btc) {
        return Math.round(btc * 100000000);
    }

    satoshisToBTC(satoshis) {
        return satoshis / 100000000;
    }

    // Estimate transaction fee (simple estimation)
    estimateFee(inputsCount, outputsCount) {
        // Basic fee estimation: 1000 satoshis per input + 500 satoshis per output
        const baseFee = 1000;
        const estimatedFee = (inputsCount * 1000) + (outputsCount * 500) + baseFee;
        return Math.max(estimatedFee, 1000); // Minimum 1000 satoshis
    }
}

module.exports = new BitcoinService();