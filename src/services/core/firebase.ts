
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, FacebookAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
import { getStorage } from "firebase/storage";

// --- CONFIGURATION ---
// Option 1: Create a '.env' file in the root directory (Recommended)
// Option 2: Hardcoded fallbacks (Restored for immediate functionality)

// --- ENVIRONMENT CONFIGURATION ---
// All Firebase config must come from environment variables.
// Create a .env.local file in the project root with:
// VITE_FIREBASE_API_KEY=your_api_key
// VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
// VITE_FIREBASE_PROJECT_ID=your_project_id
// etc.

interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

// Safely access env variables
const getEnv = (): Record<string, string | undefined> => {
  try {
    return (import.meta as any).env || {};
  } catch {
    return {};
  }
};

const env = getEnv();

const firebaseConfig: FirebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyCzsiBg3VRslHhVrT9HHmNklrgzkQ5Yico",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "gen-lang-client-0164773555.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "gen-lang-client-0164773555",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "gen-lang-client-0164773555.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "715274255576",
  appId: env.VITE_FIREBASE_APP_ID || "1:715274255576:web:54dd26e9544cc6a5bcebad",
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || "G-XZK0H4PMNW",
};

// Validate required config at startup
const validateFirebaseConfig = (): void => {
  const required: (keyof FirebaseConfig)[] = [
    "apiKey",
    "authDomain",
    "projectId",
    "appId"
  ];

  const missing = required.filter((key) => !firebaseConfig[key]);

  if (missing.length > 0) {
    const errorMsg = `Missing Firebase config: ${missing.join(", ")}. ` +
      `Create a .env.local file with VITE_FIREBASE_* variables.`;
    console.error("🔥 Firebase Configuration Error:", errorMsg);

    // In development, throw to make the error obvious
    if (env.DEV || env.MODE === "development") {
      throw new Error(errorMsg);
    }
  }
};

validateFirebaseConfig();

// Initialize Firebase
const app = initializeApp(firebaseConfig);
let analytics;

// Analytics triggers the 'Installations' request
if (typeof window !== 'undefined') {
  try {
    analytics = getAnalytics(app);
  } catch (e) {
    console.warn("Analytics init failed (likely due to ad blocker or SSR):", e);
  }
}

// Export services for the app to use
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, "us-central1");

if (import.meta.env.VITE_USE_EMULATOR === 'true') {
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  console.log("🔥 Connected to Functions Emulator");
}
export const googleProvider = new GoogleAuthProvider();
export const facebookProvider = new FacebookAuthProvider();

export default app;
