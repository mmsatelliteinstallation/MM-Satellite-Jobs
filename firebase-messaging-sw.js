importScripts("https://www.gstatic.com/firebasejs/12.6.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging-compat.js");

firebase.initializeApp({
    apiKey: "AIzaSyANgTKg6TBimhh2SvubDns1urO6wo5IGxg",
    authDomain: "mm-satellite-jobs.firebaseapp.com",
    projectId: "mm-satellite-jobs",
    storageBucket: "mm-satellite-jobs.firebasestorage.app",
    messagingSenderId: "460086920596",
    appId: "1:460086920596:web:713ac1dd118ae557c93b81"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
    const title = payload.notification?.title || "MM Satellite Jobs";

    self.registration.showNotification(title, {
        body: payload.notification?.body || "අලුත් Customer Job එකක් ලැබී ඇත.",
        icon: "/MM-Satellite-Jobs/icon.png"
    });
});