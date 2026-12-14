
const { initializeApp, cert, getApps } = require("firebase-admin/app");

let serviceAccount;

if (process.env.FIREBASE_SERVICE_ACCOUNT) {
  // Use Render environment variable
  serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
} else {
  // Use local service account file
  serviceAccount = require("./serviceAccountKey.json");
}

if (getApps().length === 0) {
  initializeApp({
    credential: cert(serviceAccount)
  });
}

module.exports = getApps()[0];
