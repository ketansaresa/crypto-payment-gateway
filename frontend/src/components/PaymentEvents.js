import React, { useState, useEffect } from 'react';
import { socket } from '../services/socket';
import { getAllPayments } from '../services/api';
import './PaymentEvents.css';

const PaymentEvents = () => {
  const [events, setEvents] = useState([]);
  const [allPayments, setAllPayments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadAllPayments();
    setupSocketListeners();
  }, []);

  const loadAllPayments = async () => {
    try {
      const payments = await getAllPayments();
      setAllPayments(payments);
    } catch (error) {
      console.error('Error loading payments:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const setupSocketListeners = () => {
    socket.on('payment_update', (data) => {
      console.log('New payment event:', data);
      setEvents(prev => [data, ...prev.slice(0, 49)]); // Keep last 50 events
      
      // Refresh payments list when new events come in
      loadAllPayments();
    });

    socket.on('connect', () => {
      console.log('Connected to server for live events');
    });

    socket.on('disconnect', () => {
      console.log('Disconnected from server');
    });
  };

  const getEventIcon = (type) => {
    switch (type) {
      case 'payment_confirmed': return '✅';
      case 'payment_expired': return '⏰';
      case 'payment_failed': return '❌';
      default: return 'ℹ️';
    }
  };

  const getEventColor = (type) => {
    switch (type) {
      case 'payment_confirmed': return 'event-confirmed';
      case 'payment_expired': return 'event-expired';
      case 'payment_failed': return 'event-failed';
      default: return 'event-unknown';
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleTimeString();
  };

  const getBlockCypherUrl = (txHash) => {
    return `https://live.blockcypher.com/btc-testnet/tx/${txHash}/`;
  };

  const truncateHash = (hash) => {
    return `${hash.slice(0, 10)}...${hash.slice(-8)}`;
  };

  if (isLoading) {
    return <div className="payment-events loading">Loading payments...</div>;
  }

  return (
    <div className="payment-events">
      <div className="events-container" role="region" aria-label="Live events and payments">
        <div className="live-events">
          <h2>Live Payment Events</h2>
          <div className="events-list" role="log" aria-live="polite">
            {events.length === 0 ? (
              <div className="no-events">
                <p>No events yet. Payment events will appear here in real-time.</p>
                <p>Create a payment request to see live updates!</p>
              </div>
            ) : (
              events.map((event, index) => (
                <div key={index} className={`event-item ${getEventColor(event.type)}`}>
                  <div className="event-header">
                    <span className="event-icon">{getEventIcon(event.type)}</span>
                    <span className="event-type">{event.type.replace('_', ' ')}</span>
                    <span className="event-time">{formatDate(event.timestamp)}</span>
                  </div>
                  <div className="event-details">
                    <div><strong>Payment ID:</strong> <code>{event.payment.payment_id}</code></div>
                    <div><strong>Amount:</strong> {event.payment.amount} BTC</div>
                    <div><strong>Client:</strong> {event.payment.client_id}</div>
                    <div><strong>From:</strong> <code>{event.payment.from_address}</code></div>
                    {event.transaction && (
                      <div>
                        <strong>Tx Hash:</strong>{' '}
                        <a 
                          href={getBlockCypherUrl(event.transaction.txHash)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tx-link"
                        >
                          {truncateHash(event.transaction.txHash)}
                        </a>
                        {event.transaction.confirmations && (
                          <span className="confirmations">
                            ({event.transaction.confirmations} confirmations)
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="all-payments">
          <h2>All Payments</h2>
          <div className="payments-list" role="region" aria-label="All payments list">
            {allPayments.length === 0 ? (
              <div className="no-payments">No payments found</div>
            ) : (
              allPayments.map(payment => (
                <div key={payment.id} className={`payment-item status-${payment.status}`}>
                  <div className="payment-header">
                    <span className={`payment-status ${payment.status}`}>
                      {payment.status}
                    </span>
                    <span className="payment-amount">{payment.amount} BTC</span>
                  </div>
                  <div className="payment-details">
                    <div><strong>ID:</strong> <code>{payment.payment_id}</code></div>
                    <div><strong>Client:</strong> {payment.client_id}</div>
                    <div><strong>From:</strong> <code>{truncateHash(payment.from_address)}</code></div>
                    <div><strong>Created:</strong> {formatDate(payment.created_at)}</div>
                    {payment.transaction_hash && (
                      <div>
                        <strong>Tx:</strong>{' '}
                        <a 
                          href={getBlockCypherUrl(payment.transaction_hash)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tx-link"
                        >
                          {truncateHash(payment.transaction_hash)}
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentEvents;