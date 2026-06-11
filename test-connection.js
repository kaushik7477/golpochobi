const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
require('dotenv').config();

async function testConnections() {
    console.log("--- Testing Connections ---");

    // 1. Test MongoDB
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log("✅ MongoDB: Connected Successfully!");
    } catch (err) {
        console.error("❌ MongoDB: Connection Failed!", err.message);
    }

    // 2. Test Cloudinary
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME.trim(),
        api_key: process.env.CLOUDINARY_API_KEY.trim(),
        api_secret: process.env.CLOUDINARY_API_SECRET.trim()
    });

    try {
        const result = await cloudinary.api.ping();
        console.log("✅ Cloudinary: Connected Successfully!");
    } catch (err) {
        console.error("❌ Cloudinary: Connection Failed!");
        console.error("Error Detail:", err);
    }

    process.exit();
}

testConnections();
