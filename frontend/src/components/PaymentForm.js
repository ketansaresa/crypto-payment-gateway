import React, { useState, useEffect } from 'react';
import { createPaymentRequest, getClientBalance } from '../services/api';
import { socket } from '../services/socket';
import './PaymentForm.css';

const PaymentForm = ({ clients }) => {
  const [selectedClient, setSelectedClient] = useState('');
  const [amount, setAmount] = useState('0.001');
  const [paymentRequest, setPaymentRequest] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [clientBalance, setClientBalance] = useState(null);
  const [isLoadingBalance, setIsLoadingBalance] = useState(false);

  // Load client balance when client is selected
  useEffect(() => {
    if (selectedClient) {
      loadClientBalance(selectedClient);
    }
  }, [selectedClient]);

  // Setup socket listeners when component mounts
  useEffect(() => {
    if (!paymentRequest) return;

    const handlePaymentUpdate = (data) => {
      if (data.payment.payment_id === paymentRequest.payment_id) {
        setPaymentRequest(data.payment);
        console.log('Payment status updated:', data);
        
        // Reload balance when payment is confirmed
        if (data.type === 'payment_confirmed' && selectedClient) {
          loadClientBalance(selectedClient);
        }
      }
    };

    socket.on('payment_update', handlePaymentUpdate);

    // Join the payment room for real-time updates
    socket.emit('join_payment', paymentRequest.payment_id);

    return () => {
      socket.off('payment_update', handlePaymentUpdate);
      if (paymentRequest) {
        socket.emit('leave_payment', paymentRequest.payment_id);
      }
    };
  }, [paymentRequest, selectedClient]);

  const loadClientBalance = async (clientId) => {
    setIsLoadingBalance(true);
    try {
      const balance = await getClientBalance(clientId);
      setClientBalance(balance);
    } catch (error) {
      console.error('Error loading client balance:', error);
      setClientBalance(null);
    } finally {
      setIsLoadingBalance(false);
    }
  };

  const handleClientChange = (e) => {
    const clientId = e.target.value;
    setSelectedClient(clientId);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (!selectedClient && clients.length > 0) {
        setSelectedClient(clients[0].id);
      }

      const request = await createPaymentRequest(selectedClient || clients[0]?.id, parseFloat(amount));
      setPaymentRequest(request);
      
      // Reload balance after creating payment
      loadClientBalance(selectedClient);
    } catch (error) {
      setError(error.response?.data?.error || 'Failed to create payment request');
      console.error('Error creating payment request:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setPaymentRequest(null);
    setError('');
    setAmount('0.001');
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'paid': return 'status-paid';
      case 'expired': return 'status-expired';
      case 'pending': return 'status-pending';
      case 'failed': return 'status-failed';
      default: return 'status-unknown';
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    alert('Copied to clipboard!');
  };

  const getBlockCypherUrl = (txHash) => {
    return `https://live.blockcypher.com/btc-testnet/tx/${txHash}/`;
  };

  const getClientAddress = () => {
    if (!selectedClient) return '';
    const client = clients.find(c => c.id === selectedClient);
    return client ? client.address : '';
  };

  return (
    <div className="payment-form">
      {!paymentRequest ? (
        <>
          <h2>Create New Payment Request</h2>
          
          {error && <div className="error-message">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="client">Select Client:</label>
              <select 
                id="client"
                value={selectedClient} 
                onChange={handleClientChange}
                required
              >
                <option value="">Choose a client...</option>
                {clients.map(client => (
                  <option key={client.id} value={client.id}>
                    {client.name} - {client.description}
                  </option>
                ))}
              </select>
            </div>

            {selectedClient && (
              <div className="client-wallet-info">
                <h4>Client Wallet Information</h4>
                <div className="wallet-details">
                  <div className="wallet-row">
                    <label>Address:</label>
                    <code>{getClientAddress()}</code>
                  </div>
                  <div className="wallet-row">
                    <label>Balance:</label>
                    <span className="balance">
                      {isLoadingBalance ? (
                        'Loading...'
                      ) : clientBalance ? (
                        `${clientBalance.final_balance} BTC`
                      ) : (
                        'N/A'
                      )}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="amount">Amount (BTC):</label>
              <input
                id="amount"
                type="number"
                step="0.00000001"
                min="0.00000001"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                placeholder="0.001"
              />
              <small>Minimum: 0.00000001 BTC</small>
            </div>

            <button 
              type="submit" 
              disabled={isLoading || !selectedClient}
              className="submit-btn"
            >
              {isLoading ? 'Creating Transaction...' : 'Create Payment Request'}
            </button>
          </form>

          <div className="demo-info">
            <h3>💡 How It Works</h3>
            <p>This demo creates real Bitcoin testnet transactions:</p>
            <ol>
              <li>Select a client and amount</li>
              <li>System creates a Bitcoin transaction from client's wallet</li>
              <li>Transaction includes OP_RETURN with Payment ID</li>
              <li>Transaction is broadcast to Bitcoin testnet</li>
              <li>System monitors for confirmations in real-time</li>
            </ol>
            
            <div className="testnet-info">
              <h4>🎯 Testnet Information</h4>
              <p>Receiving Wallet: <code>{process.env.REACT_APP_WALLET_ADDRESS}</code></p>
              <p>
                <a href="https://testnet-faucet.com/btc-testnet/" target="_blank" rel="noopener noreferrer">
                  Get Testnet BTC from Faucet
                </a>
              </p>
            </div>
          </div>
        </>
      ) : (
        <div className="payment-instructions">
          <div className="instructions-header">
            <h2>Payment Transaction Created</h2>
            <div className={`status-badge ${getStatusColor(paymentRequest.status)}`}>
              {paymentRequest.status.toUpperCase()}
            </div>
          </div>

          <div className="payment-details">
            <div className="detail-row">
              <label>Payment ID:</label>
              <div className="value-with-copy">
                <code>{paymentRequest.payment_id}</code>
                <button 
                  onClick={() => copyToClipboard(paymentRequest.payment_id)}
                  className="copy-btn"
                >
                  Copy
                </button>
              </div>
            </div>

            <div className="detail-row">
              <label>Amount:</label>
              <span className="value amount">{paymentRequest.amount} BTC</span>
            </div>

            <div className="detail-row">
              <label>From Address:</label>
              <div className="value-with-copy">
                <code>{paymentRequest.from_address}</code>
                <button 
                  onClick={() => copyToClipboard(paymentRequest.from_address)}
                  className="copy-btn"
                >
                  Copy
                </button>
              </div>
            </div>

            <div className="detail-row">
              <label>To Address:</label>
              <div className="value-with-copy">
                <code>{paymentRequest.to_address}</code>
                <button 
                  onClick={() => copyToClipboard(paymentRequest.to_address)}
                  className="copy-btn"
                >
                  Copy
                </button>
              </div>
            </div>

            <div className="detail-row">
              <label>Status:</label>
              <span className={`value ${getStatusColor(paymentRequest.status)}`}>
                {paymentRequest.status}
              </span>
            </div>

            {paymentRequest.transaction_hash && (
              <div className="detail-row">
                <label>Transaction Hash:</label>
                <div className="value-with-copy">
                  <code>
                    <a 
                      href={getBlockCypherUrl(paymentRequest.transaction_hash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tx-link"
                    >
                      {paymentRequest.transaction_hash}
                    </a>
                  </code>
                  <button 
                    onClick={() => copyToClipboard(paymentRequest.transaction_hash)}
                    className="copy-btn"
                  >
                    📋
                  </button>
                </div>
              </div>
            )}

            <div className="detail-row">
              <label>Expires:</label>
              <span className="value">
                {new Date(paymentRequest.expires_at).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="transaction-info">
            <h3>Transaction Details</h3>
            <div className="info-grid">
              <div className="info-item">
                <strong>Type:</strong>
                <span>Real Bitcoin Testnet Transaction</span>
              </div>
              <div className="info-item">
                <strong>Network:</strong>
                <span>Bitcoin Testnet</span>
              </div>
              <div className="info-item">
                <strong>OP_RETURN:</strong>
                <span>Payment ID embedded in transaction</span>
              </div>
              <div className="info-item">
                <strong>Confirmations Needed:</strong>
                <span>1</span>
              </div>
            </div>

            {paymentRequest.transaction_hash && (
              <div className="explorer-link">
                <a 
                  href={getBlockCypherUrl(paymentRequest.transaction_hash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="explorer-btn"
                >
                  View on BlockCypher Explorer
                </a>
              </div>
            )}
          </div>

          {paymentRequest.status === 'pending' && (
            <div className="waiting-confirmation">
              <div className="loading-spinner"></div>
              <p>Waiting for transaction confirmation...</p>
              <small>The system will automatically update when the transaction gets 1 confirmation.</small>
            </div>
          )}

          {paymentRequest.status === 'paid' && (
            <div className="confirmation-success">
              <div className="success-icon">Success</div>
              <p>Payment confirmed. Transaction has been successfully processed.</p>
              {paymentRequest.confirmed_at && (
                <small>Confirmed at: {new Date(paymentRequest.confirmed_at).toLocaleString()}</small>
              )}
            </div>
          )}

          <div className="actions">
            <button onClick={resetForm} className="new-payment-btn">
              Create New Payment Request
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentForm;