import React, { useState, useEffect } from 'react';
import './App.css';
import PaymentForm from './components/PaymentForm';
import PaymentStatus from './components/PaymentStatus';
import PaymentEvents from './components/PaymentEvents';
import { getDemoClients } from './services/api';

function App() {
  const [clients, setClients] = useState([]);
  const [activeTab, setActiveTab] = useState('create');

  useEffect(() => {
    loadDemoClients();
  }, []);

  const loadDemoClients = async () => {
    try {
      const clientList = await getDemoClients();
      setClients(clientList);
    } catch (error) {
      console.error('Error loading demo clients:', error);
    }
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>Crypto Payment Gateway</h1>
        <p>Bitcoin Testnet Demo - Real Bitcoin Transactions</p>
      </header>

      <nav className="tabs">
        <button
          className={activeTab === 'create' ? 'active' : ''}
          onClick={() => setActiveTab('create')}
        >
          Create Payment
        </button>
        <button
          className={activeTab === 'status' ? 'active' : ''}
          onClick={() => setActiveTab('status')}
        >
          Check Status
        </button>
        <button
          className={activeTab === 'events' ? 'active' : ''}
          onClick={() => setActiveTab('events')}
        >
          Live Events
        </button>
      </nav>

      <main className="main-content">
        {activeTab === 'create' && (
          <PaymentForm clients={clients} />
        )}
        {activeTab === 'status' && (
          <PaymentStatus />
        )}
        {activeTab === 'events' && (
          <PaymentEvents />
        )}
      </main>

      <footer className="App-footer">
        <div className="wallet-info">
          <strong>Testnet Wallet Address:</strong>
          <code>{process.env.REACT_APP_WALLET_ADDRESS}</code>
        </div>
        <p>
          This is a demo application using Bitcoin Testnet.
          No real money is involved.
        </p>
      </footer>
    </div>
  );
}

export default App;