const express = require('express');
const router = express.Router();
const { upload, cloudinary } = require('../cloudinaryConfig');
const Media = require('../models/Media');

// Max images for 'moments' section
const MAX_MOMENTS = 10;

// Upload or Update Media
router.post('/upload', (req, res) => {
    upload.single('file')(req, res, async (err) => {
        if (err) {
            console.error("Multer/Cloudinary Error:", err);
            return res.status(500).json({ error: err.message || "Upload failed during Cloudinary processing" });
        }

        try {
            const { section, place } = req.body;
            
            if (!req.file) {
                return res.status(400).json({ error: "No file uploaded" });
            }
            
            if (!section || !place) {
                return res.status(400).json({ error: "Section and Place are required" });
            }

            // Check constraints for 'moments'
            if (section === 'moments') {
                const placeNum = parseInt(place.replace('place', ''));
                if (isNaN(placeNum) || placeNum < 1 || placeNum > MAX_MOMENTS) {
                    return res.status(400).json({ error: `Moments section only allows places from 1 to ${MAX_MOMENTS}` });
                }
            }

            // Check if media already exists for this section and place
            const existingMedia = await Media.findOne({ section, place });
            
            if (existingMedia) {
                // Delete old media from Cloudinary
                try {
                    await cloudinary.uploader.destroy(existingMedia.public_id, { resource_type: existingMedia.resource_type });
                } catch (delErr) {
                    console.warn("Failed to delete old media from Cloudinary:", delErr);
                }
                
                // Update existing record
                existingMedia.url = req.file.path;
                existingMedia.public_id = req.file.filename;
                existingMedia.resource_type = req.file.mimetype.startsWith('video') ? 'video' : 'image';
                await existingMedia.save();
                return res.json({ message: "Media updated successfully", data: existingMedia });
            }

            // Create new record
            const newMedia = new Media({
                section,
                place,
                url: req.file.path,
                public_id: req.file.filename,
                resource_type: req.file.mimetype.startsWith('video') ? 'video' : 'image'
            });

            await newMedia.save();
            res.json({ message: "Media uploaded successfully", data: newMedia });

        } catch (error) {
            console.error("Database Error:", error);
            res.status(500).json({ error: error.message });
        }
    });
});

// Fetch all media
router.get('/all', async (req, res) => {
    try {
        const media = await Media.find().sort({ section: 1, place: 1 });
        res.json(media);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Fetch media by section
router.get('/section/:sectionName', async (req, res) => {
    try {
        const media = await Media.find({ section: req.params.sectionName }).sort({ place: 1 });
        res.json(media);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete media
router.delete('/:id', async (req, res) => {
    try {
        const media = await Media.findById(req.params.id);
        if (!media) return res.status(404).json({ error: "Media not found" });

        // Delete from Cloudinary
        await cloudinary.uploader.destroy(media.public_id, { resource_type: media.resource_type });
        
        // Delete from MongoDB
        await media.deleteOne();
        res.json({ message: "Media deleted successfully" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
