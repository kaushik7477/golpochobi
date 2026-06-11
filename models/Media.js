const mongoose = require('mongoose');

const MediaSchema = new mongoose.Schema({
    section: {
        type: String,
        required: true,
        enum: ['moments', 'welcome', 'packages', 'hero_video', 'other'],
        index: true
    },
    place: {
        type: String, // e.g., 'place1', 'place2'
        required: true
    },
    url: {
        type: String,
        required: true
    },
    public_id: {
        type: String,
        required: true
    },
    resource_type: {
        type: String,
        enum: ['image', 'video'],
        default: 'image'
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Compound index to ensure uniqueness per section and place
MediaSchema.index({ section: 1, place: 1 }, { unique: true });

module.exports = mongoose.model('Media', MediaSchema);
