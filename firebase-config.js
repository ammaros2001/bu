// Firebase Configuration - Secure Version with Auth
const firebaseConfig = {
    apiKey: "AIzaSyCRJXeJYYanPXQ4srAbkvPct1s2QR3CSgA",
    authDomain: "mybusinesstracker-bbc20.firebaseapp.com",
    databaseURL: "https://mybusinesstracker-bbc20-default-rtdb.firebaseio.com",
    projectId: "mybusinesstracker-bbc20",
    storageBucket: "mybusinesstracker-bbc20.firebasestorage.app",
    messagingSenderId: "33156676390",
    appId: "1:33156676390:web:16de01f33f6bf80542dfe7",
    measurementId: "G-8E54KC5QB1"
};

// استيراد مكتبات Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getDatabase, ref, set, push, onValue, update, remove } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// تهيئة Firebase
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);

// تصدير الأدوات
export { db, auth, ref, set, push, onValue, update, remove, signInWithEmailAndPassword, onAuthStateChanged, signOut };
