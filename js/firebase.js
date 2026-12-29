/* Firebase: конфиг + инициализация (Auth + Realtime Database) */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getDatabase,
  ref,
  get,
  set,
  update,
  push,
  onValue,
  remove
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDsBUjyanueNwmtn2IF6ycS6P-4cZgaxoE",
  authDomain: "admin-junior-farm.firebaseapp.com",
  databaseURL: "https://admin-junior-farm-default-rtdb.europe-west1.firebasedatabase.app/",
  projectId: "admin-junior-farm",
  storageBucket: "admin-junior-farm.firebasestorage.app",
  messagingSenderId: "144449616088",
  appId: "1:144449616088:web:8c2ac53c6d184fbd483fad"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

export {
  auth, db,
  signInWithEmailAndPassword, signOut, onAuthStateChanged,
  ref, get, set, update, push, onValue, remove
};
