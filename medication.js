const mongoose = require("mongoose");

const medicationSchema = new mongoose.Schema({
  medicationName: {
    type: String,
    required: true
  },

  medicationType: {
    type: String,
    required: true
  },

  medicationImage: {
    type: String,
    default: ""
  },

  description: {
    type: String,
    default: ""
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Medication", medicationSchema);
