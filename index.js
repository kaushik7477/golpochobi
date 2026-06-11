const express = require('express');
const path = require('path');
const connectDB = require('./db');
const bodyParser = require('body-parser');
const mediaRoutes = require('./routes/mediaRoutes');
const clientProfileRoutes = require('./routes/clientProfileRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

// Connect to Database
connectDB().then(() => {
    console.log("Database connection established.");
});

// API Routes
app.use('/api/media', mediaRoutes);
app.use('/api/client-profiles', clientProfileRoutes);

// Admin Panel (Unified Sidebar Layout)
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
});

// Client Memories routes
app.get('/memories-portal', (req, res) => {
    res.sendFile(path.join(__dirname, 'memories-portal.html'));
});

app.get('/memories/:clientId', (req, res) => {
    res.sendFile(path.join(__dirname, 'client-profile.html'));
});

app.get('/admin/client-profiles', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin-client-profiles.html'));
});

// Serve static files from the root directory
app.use(express.static(path.join(__dirname)));

// Serve index.html for any other requests (SPA support)
app.use((req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
