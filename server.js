
const express = require("express");
const mongoose = require("mongoose");
require("dotenv").config();

const app = express();

app.use(express.json());

// Medication routes
const medicationRoutes = require("./routes/medications");
app.use("/api/medications", medicationRoutes);

// Frontend files
app.use(express.static("public"));

// Main API test
app.get("/api", (req, res) => {
  res.send("Medication Tracker API is running!");
});

// Temporary diagnostic test
app.get("/api/medications-test", (req, res) => {
  res.send("Medication routes are being loaded!");
});

// MongoDB connection and server startup
const PORT = process.env.PORT || 3000;

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("Connected to MongoDB!");

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection error:", error);
    process.exit(1);
  });
