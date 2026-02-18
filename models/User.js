const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        unique: true,
    },
    password: {
        type: String,
        required: true,
    },
    height: {
        type: String, // e.g. "5'10" or "178cm"
        default: ""
    },
    weight: {
        type: String, // e.g. "70kg" or "154lbs"
        default: ""
    },
    name: {
        type: String,
        default: ""
    },
    profilePicture: {
        type: String, // URL to image
        default: ""
    },
    measurements: {
        shirtSize: { type: String, default: "" }, // S, M, L, XL, XXL
        pantSize: { type: String, default: "" }, // e.g. 32, 34
        shoeSize: { type: String, default: "" }, // e.g. 9, 10
        wrist: { type: String, default: "" },
        chest: { type: String, default: "" },
        waist: { type: String, default: "" },
        hip: { type: String, default: "" },
        inseam: { type: String, default: "" }
    },
    savedImages: [{
        url: String,
        label: String,
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],
    imageSets: [{
        setId: {
            type: String,
            default: () => new Date().getTime().toString()
        },
        description: String,
        generatedAt: {
            type: Date,
            default: Date.now
        },
        images: [{
            viewType: {
                type: String,
                enum: ['front', 'left', 'back', 'outfit']
            },
            url: String,
            label: String
        }],
        suggestions: {
            styling: String,
            accessories: String,
            occasions: String,
            generatedAt: Date
        }
    }],
    favoriteSuggestions: [{
        suggestionId: { type: String, default: () => new Date().getTime().toString() },
        setId: String, // Link back to the image set
        imageUrl: String,
        description: String,
        styling: String,
        accessories: String,
        occasions: String,
        savedAt: { type: Date, default: Date.now }
    }],
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model('User', UserSchema);
