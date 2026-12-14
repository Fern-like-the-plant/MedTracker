
const admin = require("../config/firebaseAdmin");
const { getAuth } = require("firebase-admin/auth");

async function verifyToken(req, res, next) {
  try {
    // Get the authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Access denied. Please sign in."
      });
    }

    // Extract Firebase ID token
    const idToken = authHeader.split(" ")[1];

    // Verify Firebase ID token using the modular Admin SDK
    const decodedToken = await getAuth().verifyIdToken(idToken);

    // Attach authenticated user information to request
    req.user = decodedToken;

    next();

  } catch (error) {
    console.error("Authentication error:", error);

    return res.status(401).json({
      message: "Invalid or expired authentication token."
    });
  }
}

module.exports = verifyToken;
