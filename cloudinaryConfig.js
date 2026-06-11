const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');
require('dotenv').config();

cloudinary.config({
    cloud_name: (process.env.CLOUDINARY_CLOUD_NAME || "").trim(),
    api_key: (process.env.CLOUDINARY_API_KEY || "").trim(),
    api_secret: (process.env.CLOUDINARY_API_SECRET || "").trim()
});

const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async (req, file) => {
        const isVideo = file.mimetype.startsWith('video');
        return {
            folder: 'golpochobi_media',
            resource_type: isVideo ? 'video' : 'image',
            format: isVideo ? 'mp4' : 'webp', // Auto-convert to webp for images
            transformation: isVideo ? [] : [{ width: 1200, crop: "limit", quality: "auto" }], // Auto-optimize
            public_id: `${req.body.section}_${req.body.place}_${Date.now()}`
        };
    },
});

const upload = multer({ storage: storage });

module.exports = { cloudinary, upload };
