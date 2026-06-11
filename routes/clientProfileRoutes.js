const express = require('express');
const router = express.Router();
const multer = require('multer');
const QRCode = require('qrcode');
const { cloudinary } = require('../cloudinaryConfig');
const ClientProfile = require('../models/ClientProfile');
const Guestbook = require('../models/Guestbook');

// Multer memory storage for dynamic upload stream to Cloudinary
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Helper to generate a slug from a name
function slugify(text) {
    return text
        .toString()
        .toLowerCase()
        .replace(/\s+/g, '-')           // Replace spaces with -
        .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
        .replace(/\-\-+/g, '-')         // Replace multiple - with single -
        .replace(/^-+/, '')             // Trim - from start
        .replace(/-+$/, '');            // Trim - from end
}

// 1. Upload asset to Cloudinary
router.post('/upload-asset', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "No file provided" });
    }

    try {
        const isAudio = req.file.mimetype.startsWith('audio') || req.file.originalname.endsWith('.mp3');
        const options = {
            folder: 'golpochobi_client_assets',
            resource_type: isAudio ? 'video' : 'image',
            public_id: `${isAudio ? 'audio' : 'image'}_${Date.now()}`
        };

        if (!isAudio) {
            // Apply light transformation / optimization to images
            options.transformation = [{ width: 1600, crop: "limit", quality: "auto" }];
        } else {
            options.format = 'mp3';
        }

        const uploadStream = cloudinary.uploader.upload_stream(options, (error, result) => {
            if (error) {
                console.error("Cloudinary upload stream error:", error);
                return res.status(500).json({ error: error.message });
            }
            res.json({
                url: result.secure_url,
                public_id: result.public_id
            });
        });

        uploadStream.end(req.file.buffer);
    } catch (err) {
        console.error("Upload handler error:", err);
        res.status(500).json({ error: err.message });
    }
});

// 2. Create profile
router.post('/', async (req, res) => {
    try {
        const { name, welcomeText, pin, isLocked, heroImage, gallery, audioTrack, youtubeUrl } = req.body;

        if (!name || !welcomeText || !heroImage) {
            return res.status(400).json({ error: "Name, Welcome Text, and Hero Cover Image are required." });
        }

        // Generate clean unique clientId
        const baseSlug = slugify(name) || 'client';
        const uniqueSuffix = Math.floor(100000 + Math.random() * 900000).toString(36); // 4-char string
        const clientId = `${baseSlug}-${uniqueSuffix}`;

        const newProfile = new ClientProfile({
            name,
            welcomeText,
            pin: pin || null,
            isLocked: isLocked || false,
            heroImage,
            gallery: gallery || [],
            audioTrack: audioTrack || null,
            youtubeUrl: youtubeUrl || null,
            clientId
        });

        await newProfile.save();
        res.json({ success: true, data: newProfile });
    } catch (error) {
        console.error("Create profile database error:", error);
        res.status(500).json({ error: error.message });
    }
});

// 3. Get all profiles (Admin panel CRUD listing)
router.get('/', async (req, res) => {
    try {
        const profiles = await ClientProfile.find().sort({ createdAt: -1 });
        res.json(profiles);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 4. Get only public, unlocked profiles (Memories Portal page grid)
router.get('/public', async (req, res) => {
    try {
        // Find profiles where isLocked is false and PIN is not set (null or empty string)
        const publicProfiles = await ClientProfile.find({
            isLocked: false,
            $or: [
                { pin: null },
                { pin: "" }
            ]
        }, 'clientId name heroImage createdAt').sort({ createdAt: -1 });
        
        res.json(publicProfiles);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 5. Get single profile
// Shield details if locked or password protected
router.get('/:clientId', async (req, res) => {
    try {
        const profile = await ClientProfile.findOne({ clientId: req.params.clientId });
        if (!profile) {
            return res.status(404).json({ error: "Client profile not found" });
        }

        if (profile.isLocked) {
            return res.json({ isLocked: true });
        }

        if (profile.pin) {
            // Return shield payload
            return res.json({
                isPasswordProtected: true,
                name: profile.name,
                clientId: profile.clientId
            });
        }

        // Return full public profile details
        res.json(profile);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 6. Verify password (PIN) and return full profile details
router.post('/:clientId/verify', async (req, res) => {
    try {
        const { pin } = req.body;
        const profile = await ClientProfile.findOne({ clientId: req.params.clientId });
        if (!profile) {
            return res.status(404).json({ error: "Client profile not found" });
        }

        if (profile.isLocked) {
            return res.status(403).json({ error: "This profile is locked and cannot be viewed." });
        }

        if (profile.pin !== pin) {
            return res.status(401).json({ error: "Incorrect 4-digit PIN." });
        }

        // Send full details upon success
        res.json(profile);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 7. Update profile
router.put('/:clientId', async (req, res) => {
    try {
        const { name, welcomeText, pin, isLocked, heroImage, gallery, audioTrack, youtubeUrl } = req.body;
        
        const profile = await ClientProfile.findOne({ clientId: req.params.clientId });
        if (!profile) {
            return res.status(404).json({ error: "Client profile not found" });
        }

        profile.name = name || profile.name;
        profile.welcomeText = welcomeText || profile.welcomeText;
        profile.pin = pin !== undefined ? (pin || null) : profile.pin;
        profile.isLocked = isLocked !== undefined ? isLocked : profile.isLocked;
        profile.heroImage = heroImage || profile.heroImage;
        profile.gallery = gallery || profile.gallery;
        profile.audioTrack = audioTrack !== undefined ? audioTrack : profile.audioTrack;
        profile.youtubeUrl = youtubeUrl !== undefined ? youtubeUrl : profile.youtubeUrl;

        await profile.save();
        res.json(profile);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 8. Delete profile and its associated assets from Cloudinary
router.delete('/:clientId', async (req, res) => {
    try {
        const profile = await ClientProfile.findOne({ clientId: req.params.clientId });
        if (!profile) {
            return res.status(404).json({ error: "Client profile not found" });
        }

        // Clean up assets in Cloudinary
        const deleteAsset = async (asset, resourceType = 'image') => {
            if (asset && asset.public_id) {
                try {
                    await cloudinary.uploader.destroy(asset.public_id, { resource_type: resourceType });
                } catch (err) {
                    console.warn(`Failed to delete asset ${asset.public_id} from Cloudinary:`, err);
                }
            }
        };

        // Delete hero cover
        await deleteAsset(profile.heroImage, 'image');

        // Delete audio track
        if (profile.audioTrack) {
            await deleteAsset(profile.audioTrack, 'video');
        }

        // Delete gallery images
        if (profile.gallery && profile.gallery.length > 0) {
            for (const img of profile.gallery) {
                await deleteAsset(img, 'image');
            }
        }

        // Delete guestbook messages
        await Guestbook.deleteMany({ clientId: profile.clientId });

        // Delete client profile from DB
        await profile.deleteOne();
        res.json({ message: "Client profile and assets deleted successfully." });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 9. QR Code generation engine (IMMUTABILITY CONSTRAINT checked)
router.post('/:clientId/generate-qr', async (req, res) => {
    try {
        const profile = await ClientProfile.findOne({ clientId: req.params.clientId });
        if (!profile) {
            return res.status(404).json({ error: "Client profile not found" });
        }

        // Immutability constraint: QR code can be generated only once
        if (profile.qrGenerated) {
            return res.status(400).json({ error: "QR Code link already generated. Mutation is not allowed." });
        }

        // Build the target secure profile URL
        // Example: http://localhost:3000/memories/client-slug-123456
        const protocol = req.protocol;
        const host = req.get('host');
        const secureUrl = `${protocol}://${host}/memories/${profile.clientId}`;

        // Generate QR Code as DataURL PNG
        const qrCodeDataUrl = await QRCode.toDataURL(secureUrl, {
            errorCorrectionLevel: 'H',
            margin: 2,
            width: 400
        });

        // Save to DB and lock mutation
        profile.qrCodeDataUrl = qrCodeDataUrl;
        profile.qrGenerated = true;
        await profile.save();

        res.json({
            success: true,
            qrCodeDataUrl: profile.qrCodeDataUrl,
            message: "Unique QR code generated successfully and locked."
        });
    } catch (error) {
        console.error("QR Code generation error:", error);
        res.status(500).json({ error: error.message });
    }
});

// 10. Write guestbook wish
router.post('/:clientId/guestbook', async (req, res) => {
    try {
        const { name, message } = req.body;
        if (!name || !message) {
            return res.status(400).json({ error: "Name and Message are required." });
        }

        const wish = new Guestbook({
            clientId: req.params.clientId,
            name,
            message
        });

        await wish.save();
        res.json(wish);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 11. Get guestbook wishes
router.get('/:clientId/guestbook', async (req, res) => {
    try {
        const messages = await Guestbook.find({ clientId: req.params.clientId }).sort({ createdAt: -1 });
        res.json(messages);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
