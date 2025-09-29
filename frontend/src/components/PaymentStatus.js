import React, { useState } from 'react';
import { getPaymentStatus } from '../services/api';
import './PaymentStatus.css';

const PaymentStatus = () => {
  const [paymentId, setPaymentId] = useState('');
  const [payment, setPayment] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCheckStatus = async (e) => {
    e.preventDefault();
    if (!paymentId.trim()) return;

    setIsLoading(true);
    setError('');
    
    try {
      const paymentData = await getPaymentStatus(paymentId);
      setPayment(paymentData);
    } catch (error) {
      setError(error.response?.data?.error || 'Payment not found');
      setPayment(null);
    } finally {
      setIsLoading(false);
    }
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

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  const getBlockCypherUrl = (txHash) => {
    return `https://live.blockcypher.com/btc-testnet/tx/${txHash}/`;
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    alert('Copied to clipboard!');
  };

  return (
    <div className="payment-status">
      <h2>Check Payment Status</h2>
      
      <form onSubmit={handleCheckStatus} className="status-form">
        <div className="form-group">
          <label htmlFor="paymentId">Enter Payment ID:</label>
          <input
            id="paymentId"
            type="text"
            value={paymentId}
            onChange={(e) => setPaymentId(e.target.value)}
            placeholder="Enter your Payment ID..."
            required
          />
        </div>
        <button type="submit" disabled={isLoading}>
          {isLoading ? 'Checking...' : 'Check Status'}
        </button>
      </form>

      {error && <div className="error-message">{error}</div>}

      {payment && (
        <div className="payment-details">
          <div className="details-header">
            <h3>Payment Details</h3>
            <span className={`status-badge ${getStatusColor(payment.status)}`}>
              {payment.status.toUpperCase()}
            </span>
          </div>

          <div className="details-table-wrapper">
            <table className="details-table">
              <tbody>
                <tr>
                  <th>Payment ID</th>
                  <td>
                    <div className="value-with-copy">
                      <code>{payment.payment_id}</code>
                      <button 
                        onClick={() => copyToClipboard(payment.payment_id)}
                        className="copy-btn small"
                      >
                        Copy
                      </button>
                    </div>
                  </td>
                </tr>
                <tr>
                  <th>Client ID</th>
                  <td>{payment.client_id}</td>
                </tr>
                <tr>
                  <th>Amount</th>
                  <td><span className="amount">{payment.amount} BTC</span></td>
                </tr>
                <tr>
                  <th>From Address</th>
                  <td>
                    <div className="value-with-copy">
                      <code>{payment.from_address}</code>
                      <button 
                        onClick={() => copyToClipboard(payment.from_address)}
                        className="copy-btn small"
                      >
                        📋
                      </button>
                    </div>
                  </td>
                </tr>
                <tr>
                  <th>To Address</th>
                  <td>
                    <div className="value-with-copy">
                      <code>{payment.to_address}</code>
                      <button 
                        onClick={() => copyToClipboard(payment.to_address)}
                        className="copy-btn small"
                      >
                        📋
                      </button>
                    </div>
                  </td>
                </tr>
                <tr>
                  <th>Created</th>
                  <td>{formatDate(payment.created_at)}</td>
                </tr>
                <tr>
                  <th>Expires</th>
                  <td>{formatDate(payment.expires_at)}</td>
                </tr>
                {payment.transaction_hash && (
                  <tr>
                    <th>Transaction Hash</th>
                    <td>
                      <div className="value-with-copy">
                        <code>
                          <a 
                            href={getBlockCypherUrl(payment.transaction_hash)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="tx-link"
                          >
                            {payment.transaction_hash}
                          </a>
                        </code>
                        <button 
                          onClick={() => copyToClipboard(payment.transaction_hash)}
                          className="copy-btn small"
                        >
                          Copy
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
                {payment.status === 'paid' && payment.confirmed_at && (
                  <tr>
                    <th>Confirmed At</th>
                    <td>{formatDate(payment.confirmed_at)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {payment.status === 'pending' && (
            <div className="time-remaining">
              <div className="loading-spinner small"></div>
              <strong>Time remaining: </strong>
              {Math.max(0, Math.round((new Date(payment.expires_at) - new Date()) / 60000))} minutes
              <br />
              <small>Waiting for transaction confirmation on Bitcoin testnet...</small>
            </div>
          )}

          {payment.status === 'paid' && payment.transaction_hash && (
            <div className="explorer-section">
              <a 
                href={getBlockCypherUrl(payment.transaction_hash)}
                target="_blank"
                rel="noopener noreferrer"
                className="explorer-btn"
              >
                🔍 View Transaction on BlockCypher Explorer
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PaymentStatus;