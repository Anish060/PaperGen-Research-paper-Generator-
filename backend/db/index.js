const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.NEON_DATABASE_URL,
    ssl: {
        rejectUnauthorized: false
    }
});

const query = async (text, params) => {
    try {
        const start = Date.now();
        const res = await pool.query(text, params);
        const duration = Date.now() - start;
        console.log('Executed query', { text, duration, rows: res.rowCount });
        return res;
    } catch (error) {
        console.error('Database query error:', error.message);
        throw error;
    }
};

// Initial setup to create table if it doesn't exist
const initializeDb = async () => {
    // 1. Create table if it doesn't exist
    const createTableQuery = `
        CREATE TABLE IF NOT EXISTS papers (
            id SERIAL PRIMARY KEY,
            title TEXT NOT NULL,
            prompt TEXT NOT NULL,
            latex_content TEXT NOT NULL,
            style TEXT DEFAULT 'ieee',
            long_form BOOLEAN DEFAULT false,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    `;
    await query(createTableQuery);

    // 2. Migration: Add columns to existing table if they are missing
    try {
        await query("ALTER TABLE papers ADD COLUMN IF NOT EXISTS style TEXT DEFAULT 'ieee'");
        await query("ALTER TABLE papers ADD COLUMN IF NOT EXISTS long_form BOOLEAN DEFAULT false");
        console.log('Schema migration (ALTER TABLE) completed or columns already exist.');
    } catch (migErr) {
        console.error('Migration failed:', migErr.message);
    }
};

module.exports = { query, initializeDb };
