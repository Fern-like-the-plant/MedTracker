
const mongoose = require("mongoose");

const medicationSchema = new mongoose.Schema({

  // Firebase user who owns this medication
userId: {
  type: String,
  required: true,
  index: true
},

  // Medication information
  medicationName: {
    type: String,
    required: true,
    trim: true
  },

  medicationType: {
    type: String,
    required: true
  },

  description: {
    type: String,
    default: ""
  },

  // Medication image stored in Cloudinary
  medicationImage: {
    url: {
      type: String,
      default: ""
    },
    publicId: {
      type: String,
      default: ""
    }
  },

  // Current inventory
  quantity: {
    type: Number,
    required: true,
    min: 0
  },

  unit: {
    type: String,
    required: true
  },

  // Expiry information
  expiryDate: {
    type: Date,
    required: true
  },

  // Low inventory notification level
  lowStockThreshold: {
    type: Number,
    default: 5,
    min: 0
  },

  // Track medication usage
  usageHistory: [
    {
      amountUsed: {
        type: Number,
        required: true,
        min: 0.01
      },

      date: {
        type: Date,
        default: Date.now
      }
    }
  ],

  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now
  },

  updatedAt: {
    type: Date,
    default: Date.now
  }

});

module.exports = mongoose.model("Medication", medicationSchema);
