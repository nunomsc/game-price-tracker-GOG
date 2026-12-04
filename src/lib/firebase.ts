import { initializeApp } from 'firebase/app';
import { initializeFirestore, getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  projectId: "gen-lang-client-0021969882",
  appId: "1:13620524068:web:ce893b7d36cbd9b171d4b1",
  apiKey: "AIzaSyDFgZb4LqPV1cA0RHjB8E_gxjk_MU8egPI",
  authDomain: "gen-lang-client-0021969882.firebaseapp.com",
  storageBucket: "gen-lang-client-0021969882.firebasestorage.app",
  messagingSenderId: "13620524068"
};

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Initialize Firestore with custom databaseId as third parameter of initializeFirestore
const db = initializeFirestore(app, {}, "ai-studio-gamepricetracker-6c4ad0d9-773c-4ec9-9466-dd894cb0d157");

const auth = getAuth(app);

export { app, db, auth };
