require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

// Universal Middleware with Increased Limits (100MB)
app.use(cors());
app.use((req, res, next) => {
    console.log(`[BACKEND] ${req.method} ${req.url} - Size: ${req.headers['content-length']} bytes`);
    next();
});
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

const paperRoutes = require('./routes/paper');
const { initializeDb } = require('./db/index');

app.use('/api/papers', paperRoutes);

// Conditionally initialize DB
if (process.env.NEON_DATABASE_URL) {
    initializeDb().then(() => {
        console.log('Database initialized');
    }).catch(err => {
        console.error('Database initialization failed:', err.message);
    });
}

app.get('/health', (req, res) => {
    res.json({ status: 'ok', message: 'Research Paper Generator API is running' });
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
