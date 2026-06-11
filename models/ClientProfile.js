const mongoose = require('mongoose');

const MediaAssetSchema = new mongoose.Schema({
    url: { type: String, required: true },
    public_id: { type: String, required: true }
}, { _id: false });

const ClientProfileSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    welcomeText: {
        type: String,
        required: true
    },
    pin: {
        type: String,
        default: null,
        validate: {
            validator: function(v) {
                // Pin should be either null/empty or exactly a 4-digit numeric string
                return !v || /^\d{4}$/.test(v);
            },
            message: props => `${props.value} is not a valid 4-digit PIN!`
        }
    },
    isLocked: {
        type: Boolean,
        default: false
    },
    heroImage: {
        type: MediaAssetSchema,
        required: true
    },
    gallery: {
        type: [MediaAssetSchema],
        default: [],
        validate: [
            function(val) { return val.length <= 10; },
            'Gallery exceeds the limit of 10 images'
        ]
    },
    audioTrack: {
        type: MediaAssetSchema,
        default: null
    },
    youtubeUrl: {
        type: String,
        trim: true,
        default: null
    },
    clientId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    qrCodeDataUrl: {
        type: String,
        default: null
    },
    qrGenerated: {
        type: Boolean,
        default: false
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('ClientProfile', ClientProfileSchema);
