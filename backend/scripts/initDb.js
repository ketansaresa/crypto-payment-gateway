const { pool } = require('../config/database');
require('dotenv').config();

const initDatabase = async () => {
  try {
    console.log('🔄 Initializing database...');

    // Create payment_requests table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS payment_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        client_id VARCHAR(255) NOT NULL,
        amount DECIMAL(18, 8) NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        payment_id UUID NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT NOW(),
        expires_at TIMESTAMP NOT NULL,
        transaction_hash VARCHAR(255),
        confirmed_at TIMESTAMP,
        from_address VARCHAR(255),
        to_address VARCHAR(255),
        client_wif VARCHAR(255) NOT NULL,
        client_address VARCHAR(255) NOT NULL
      );
    `);

    // Create demo_clients table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS demo_clients (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        description TEXT,
        private_key VARCHAR(255) NOT NULL,
        public_key VARCHAR(255) NOT NULL,
        address VARCHAR(255) NOT NULL UNIQUE,
        wif VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // Clear existing demo clients and insert fresh ones
    await pool.query('DELETE FROM demo_clients');

    // Insert demo clients with their wallet information
    await pool.query(`
      INSERT INTO demo_clients (name, description, private_key, public_key, address, wif) VALUES
      (
        'E-commerce Store', 
        'Online retail store for electronics',
        'e53eae9e068a454490e0e0c4f1ddd4dc28e32d9d4a3e1cc00e26fa99f9f42238',
        '03a48597c18e57cf9e1af17708d979f4480fde82c9bd06907cfa51706181acf9b4',
        'mqzcjadG6q7Vgp3w9cW15Sc26oiaWHzdDQ',
        'cVGKj6mPJXBzhoGPWMs3BT1WGJjEivnqpDjS4U8v5n1UE6LaFQGn'
      ),
      (
        'SaaS Platform', 
        'Monthly subscription service',
        'e4efdfdddaecb3574e59cf19ea8e6d22457fc73b277b40b93f518e8ec18f227b',
        '0206780390cc400c2c84da61882f2a4443226b73a85532d318f0311a08368932af',
        'n2RbLTqKiR7pGewwM4bMa9UMMoSMDfBWge',
        'cVFj24k4VJSE2zw5akuuBJZqR1hFskKnMpuXyuUNGXhw79AwgqES'
      ),
      (
        'Freelancer Platform', 
        'Payment for freelance services',
        'e8acd872d7d20af4bdb6462730331920f40dc65f71245b0ccc578cb852fed56e',
        '033f00c57bf072d361e61a33d21d0ad62ad92829657efef8e209727719ea5c8e19',
        'mouZJcjL93XKvY1qUsxYdn4K9irRga4Gao',
        'cVNzUc5yEiexKpPnKW7KBS6yzqeh2H4gq1LuVDuALwCMGmuyPqVN'
      ),
      (
        'Digital Marketplace', 
        'Digital products and downloads',
        'e230b7776d2b8ec48ea008979177106fe74505473690e03eb875140a70da2080',
        '03e38d3cd202664fc3c542d3c1f9783253f80b57ffeb634081c565f6946fa08ae3',
        'mrP7MQtE2wewXqkPfh2HmYYXTpkdjAMUWD',
        'cVAPLqqFkBuiLTZ8zqPc8Rqy2Ns2mviDAoammMWZrrQZn4X3WoJk'
      ),
      (
        'Donation Platform', 
        'Charity and donation payments',
        'f7b1e0e4b0c232cb19f4e03721ae1135cf85e1460639fc8b4ed4b9063156aa3c',
        '020c67cde08f9b555b66eceb311c540213eb6789e098bc8fa6e31c7bae3dc93627',
        'mzfFjcmLiPBHQp2gSMZ8oULSHf7ErPuHGK',
        'cVtBrp6aVuo2FWn1Vgivk66MeAgpXrZWZnjL7rMVCtHbFrashb7c'
      );
    `);

    console.log('✅ Database initialized successfully!');
    console.log('📊 Demo clients with wallets created');

  } catch (error) {
    console.error('❌ Database initialization failed:', error);
  } finally {
    await pool.end();
  }
};

initDatabase();