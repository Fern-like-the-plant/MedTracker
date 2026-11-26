const mongoose = require("mongoose");

const prescriptionSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true
  },

  medicationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Medication",
    required: true
  },

  conditionTreated: {
    type: String,
    required: true
  },

  prescribedDose: {
    quantity: Number,
    unit: String
  },

  containerQuantity: {
    quantity: Number,
    unit: String
  },

  remainingQuantity: {
    quantity: Number,
    unit: String
  },

  prescriptionLength: {
    value: Number,
    unit: String
  },

  startDate: {
    type: Date,
    default: Date.now
  },

  endDate: Date,

  instructions: {
    food: String,
    additionalNotes: String
  },

  status: {
    type: String,
    enum: ["active", "completed", "discontinued"],
    default: "active"
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Prescription", prescriptionSchema);
