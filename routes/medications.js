
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/verifyToken");
const multer = require("multer");
const cloudinary = require("../config/cloudinary");
const Medication = require("../models/medication");

// Require authentication for all medication routes
router.use(verifyToken);

// Receive images in memory before uploading to Cloudinary
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Please upload a JPG, PNG, or WEBP image."));
    }
  }
});

// Upload image to Cloudinary
function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "medtracker" },
      (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve(result);
        }
      }
    );

    stream.end(buffer);
  });
}

// ==========================================
// ADD A NEW MEDICATION
// ==========================================

router.post("/", upload.single("medicationImage"), async (req, res) => {
  let uploadedImage = null;
  const userId = req.user.uid;


  try {
    const {
      medicationName,
      medicationType,
      description,
      quantity,
      unit,
      expiryDate,
      lowStockThreshold
    } = req.body;

    if (
      !medicationName ||
      !medicationType ||
      quantity === undefined ||
      !unit ||
      !expiryDate
    ) {
      return res.status(400).json({
        message: "Please provide all required medication information."
      });
    }

    if (
      !Number.isFinite(Number(quantity)) ||
      Number(quantity) < 0 ||
      (lowStockThreshold !== undefined &&
        (!Number.isFinite(Number(lowStockThreshold)) ||
          Number(lowStockThreshold) < 0))
    ) {
      return res.status(400).json({
        message: "Please enter valid inventory quantities."
      });
    }

    const parsedExpiryDate = new Date(expiryDate);

    if (Number.isNaN(parsedExpiryDate.getTime())) {
      return res.status(400).json({
        message: "Please provide a valid expiry date."
      });
    }

    if (req.file) {
      uploadedImage = await uploadToCloudinary(req.file.buffer);
    }

    const medication = new Medication({
      // Assign medication to authenticated Firebase user
      userId: req.user.uid,

      medicationName,
      medicationType,
      description: description || "",
      quantity: Number(quantity),
      unit,
      expiryDate: parsedExpiryDate,
      lowStockThreshold:
        lowStockThreshold === undefined
          ? 5
          : Number(lowStockThreshold),

      medicationImage: {
        url: uploadedImage ? uploadedImage.secure_url : "",
        publicId: uploadedImage ? uploadedImage.public_id : ""
      }
    });

    await medication.save();

    res.status(201).json({
      message: "Medication added successfully!",
      medication
    });

  } catch (error) {
    if (uploadedImage) {
      try {
        await cloudinary.uploader.destroy(uploadedImage.public_id);
      } catch (cleanupError) {
        console.error("Image cleanup error:", cleanupError);
      }
    }

    console.error("Medication upload error:", error);

    res.status(500).json({
      message: "Unable to add medication."
    });
  }
});

// ==========================================
// RETRIEVE ALL USER MEDICATIONS
// ==========================================

router.get("/", async (req, res) => {
  try {
    const medications = await Medication.find({
     userId: req.user.uid
    }).sort({ createdAt: -1 });

    res.json(medications);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to retrieve medications."
    });
  }
});

// ==========================================
// EDIT AN EXISTING MEDICATION
// ==========================================

router.put("/:id", upload.single("medicationImage"), async (req, res) => {
  let uploadedImage = null;

  try {
    const {
      medicationName,
      medicationType,
      description,
      quantity,
      unit,
      expiryDate,
      lowStockThreshold
    } = req.body;

    // Find medication belonging to authenticated user
    const medication = await Medication.findOne({
      _id: req.params.id,
      userId: req.user.uid
    });

    if (!medication) {
      return res.status(404).json({
        message: "Medication not found."
      });
    }

    // Validate required information
    if (
      !medicationName?.trim() ||
      !medicationType ||
      quantity === undefined ||
      !unit ||
      !expiryDate
    ) {
      return res.status(400).json({
        message: "Please complete all required fields."
      });
    }

    // Validate quantity
    const parsedQuantity = Number(quantity);

    const parsedThreshold =
      lowStockThreshold === undefined || lowStockThreshold === ""
        ? (medication.lowStockThreshold ?? 5)
        : Number(lowStockThreshold);

    if (
      !Number.isFinite(parsedQuantity) ||
      parsedQuantity < 0 ||
      !Number.isFinite(parsedThreshold) ||
      parsedThreshold < 0
    ) {
      return res.status(400).json({
        message: "Please enter valid inventory quantities."
      });
    }

    // Validate expiry date
    const parsedExpiryDate = new Date(expiryDate);

    if (Number.isNaN(parsedExpiryDate.getTime())) {
      return res.status(400).json({
        message: "Please enter a valid expiry date."
      });
    }

    // Keep track of previous image
    const oldImagePublicId = medication.medicationImage?.publicId;

    // Upload replacement image if selected
    if (req.file) {
      uploadedImage = await uploadToCloudinary(req.file.buffer);

      medication.medicationImage = {
        url: uploadedImage.secure_url,
        publicId: uploadedImage.public_id
      };
    }

    // Update medication information
    medication.medicationName = medicationName.trim();
    medication.medicationType = medicationType;
    medication.description = description || "";
    medication.quantity = parsedQuantity;
    medication.unit = unit;
    medication.expiryDate = parsedExpiryDate;
    medication.lowStockThreshold = parsedThreshold;
    medication.updatedAt = new Date();

    await medication.save();

    // Delete previous image after successful save
    if (
      uploadedImage &&
      oldImagePublicId &&
      oldImagePublicId !== uploadedImage.public_id
    ) {
      try {
        await cloudinary.uploader.destroy(oldImagePublicId);
      } catch (cleanupError) {
        console.error("Old image cleanup error:", cleanupError);
      }
    }

    res.json({
      message: "Medication updated successfully!",
      medication
    });

  } catch (error) {
    if (uploadedImage) {
      try {
        await cloudinary.uploader.destroy(uploadedImage.public_id);
      } catch (cleanupError) {
        console.error("New image cleanup error:", cleanupError);
      }
    }

    console.error("Medication update error:", error);

    res.status(500).json({
      message: "Unable to update medication."
    });
  }
});

// ==========================================
// RECORD MEDICATION USAGE
// ==========================================

router.post("/:id/usage", async (req, res) => {
  try {
    const { amountUsed } = req.body;

    // Find medication belonging to authenticated user
    const medication = await Medication.findOne({
      _id: req.params.id,
      userId: req.user.uid
    });

    if (!medication) {
      return res.status(404).json({
        message: "Medication not found."
      });
    }

    // Validate amount used
    const parsedAmount = Number(amountUsed);

    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      return res.status(400).json({
        message: "Please enter a valid amount greater than zero."
      });
    }

    // Make sure the user has enough medication
    if (parsedAmount > medication.quantity) {
      return res.status(400).json({
        message: "You cannot use more medication than you have in inventory."
      });
    }

    // Subtract the amount used
    medication.quantity -= parsedAmount;

    // Save usage record
    medication.usageHistory.push({
      amountUsed: parsedAmount,
      date: new Date()
    });

    medication.updatedAt = new Date();

    await medication.save();

    res.json({
      message: "Medication usage recorded successfully!",
      medication
    });

  } catch (error) {
    console.error("Medication usage error:", error);

    res.status(500).json({
      message: "Unable to record medication usage."
    });
  }
});

// ==========================================
// DELETE A MEDICATION
// ==========================================

router.delete("/:id", async (req, res) => {
  try {
    // Find and delete only if medication belongs to user
    const medication = await Medication.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.uid
    });

    if (!medication) {
      return res.status(404).json({
        message: "Medication not found."
      });
    }

    // Delete its Cloudinary image, if one exists
    if (medication.medicationImage?.publicId) {
      try {
        await cloudinary.uploader.destroy(
          medication.medicationImage.publicId
        );
      } catch (imageError) {
        console.error("Could not delete medication image:", imageError);
      }
    }

    res.json({
      message: "Medication deleted successfully."
    });

  } catch (error) {
    console.error("Error deleting medication:", error);

    res.status(500).json({
      message: "Could not delete medication."
    });
  }
});

module.exports = router;
