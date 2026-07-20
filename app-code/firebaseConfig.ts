import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
// @ts-ignore
import { initializeAuth, getReactNativePersistence } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";

const firebaseConfig = {
  apiKey: "AIzaSyA-fhggX1FrMSi1f6zyC5UUDJHwABsarW8",
  authDomain: "fit-riri-5c3ba.firebaseapp.com",
  databaseURL: "https://fit-riri-5c3ba-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "fit-riri-5c3ba",
  storageBucket: "fit-riri-5c3ba.firebasestorage.app",
  messagingSenderId: "67086772074",
  appId: "1:67086772074:web:a84d6703110d7b00a3e713",
  measurementId: "G-0CZ7W10NQ5"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Realtime Database
const db = getDatabase(app);

// Initialize Auth with Mobile Persistence (Keeps you logged in!)
const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

export { app, db, auth };