const mongoose = require('mongoose');

const OrderSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    items: [{
        label: String,
        image: String,
        price: Number,
        quantity: Number,
        itemTotal: Number
    }],
    totalAmount: {
        type: Number,
        required: true
    },
    status: {
        type: String,
        enum: ['Order Confirmed', 'Fabric Pickup', 'In Stitching', 'Dispatched', 'Out for Delivery', 'Delivered'],
        default: 'Order Confirmed'
    },
    estimatedDelivery: {
        type: Date
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    measurements: {
        chest: String,
        waist: String,
        hips: String,
        shoulder: String,
        length: String,
        additionalNotes: String
    }
});

module.exports = mongoose.model('Order', OrderSchema);
