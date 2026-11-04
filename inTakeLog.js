const mongoose = require("mongoose");

const intakeLogSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true
  },

  prescriptionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Prescription",
    required: true
  },

  scheduledDateTime: Date,

  intakeDateTime: {
    type: Date,
    default: Date.now
  },

  doseTaken: {
    quantity: Number,
    unit: String
  },

  status: {
    type: String,
    enum: ["taken", "skipped", "missed"],
    default: "taken"
  },

  notes: String
});

module.exports = mongoose.model("IntakeLog", intakeLogSchema);
