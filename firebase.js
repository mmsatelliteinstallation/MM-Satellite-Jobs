
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import { 
    getFirestore 
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
    getAuth
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyANgTKg6TBimhh2SvubDns1urO6wo5IGxg",
    authDomain: "mm-satellite-jobs.firebaseapp.com",
    projectId: "mm-satellite-jobs",
    storageBucket: "mm-satellite-jobs.firebasestorage.app",
    messagingSenderId: "460086920596",
    appId: "1:460086920596:web:713ac1dd118ae557c93b81"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export { app };
