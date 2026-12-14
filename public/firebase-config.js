
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  sendEmailVerification,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyAuPlBqIPr75M3Y-4OY-Q6jx6ZPbRZrgY8",
  authDomain: "medtracker-d1a80.firebaseapp.com",
  projectId: "medtracker-d1a80",
  storageBucket: "medtracker-d1a80.firebasestorage.app",
  messagingSenderId: "541907437599",
  appId: "1:541907437599:web:a68ac1a4e766a8b33c2d2a"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

export {
  auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  sendEmailVerification,
  updateProfile
};
