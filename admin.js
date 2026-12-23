
import { auth, db, app } from "./firebase.js";

import {
    getMessaging,
    getToken
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging.js";

import {
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    collection,
    getDocs,
    updateDoc,
    deleteDoc,
    doc,
    query,
    orderBy,
    serverTimestamp,
    setDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const messaging = getMessaging(app);

const notificationButton =
    document.getElementById("enableNotificationsBtn");

const notificationMessage =
    document.getElementById("notificationMessage");

// Enable and save notification token
notificationButton.addEventListener("click", async () => {
    try {
        if (!auth.currentUser) {
            notificationMessage.textContent =
                "පළමුව Admin Login වන්න.";
            return;
        }

        const permission = await Notification.requestPermission();

        if (permission !== "granted") {
            notificationMessage.textContent =
                "Notification අවසරය ලබාදී නැහැ.";
            return;
        }

        const registration = await navigator.serviceWorker.register(
            "/MM-Satellite-Jobs/firebase-messaging-sw.js"
        );

        const token = await getToken(messaging, {
            vapidKey: "BKMH3BzWR6YN7KH1-6qWo-B5zbaBOb4LJ7YEoLlEb_1YjJTfXQ1EO9krSkCTjjk",
            serviceWorkerRegistration: registration
        });

        if (!token) {
            throw new Error("FCM Token ලබාගත නොහැක.");
        }

        await setDoc(
            doc(db, "adminTokens", auth.currentUser.uid),
            {
                token: token,
                updatedAt: serverTimestamp()
            }
        );

        notificationMessage.textContent =
            "සාර්ථකයි! Phone Notification Token එක Save වුණා.";

    } catch (error) {
        console.error(error);
        notificationMessage.textContent =
            "ගැටලුවක් ඇතිවුණා: " + error.message;
    }
});

const loginPage = document.getElementById("loginPage");
const dashboardPage = document.getElementById("dashboardPage");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const jobsList = document.getElementById("jobsList");

const allJobsBtn = document.getElementById("allJobsBtn");
const newJobsBtn = document.getElementById("newJobsBtn");
const completedJobsBtn = document.getElementById("completedJobsBtn");
const trashBtn = document.getElementById("trashBtn");

let currentView = "all";

const FIVE_DAYS = 5 * 24 * 60 * 60 * 1000;

// Login
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("adminEmail").value;
    const password = document.getElementById("adminPassword").value;

    loginMessage.textContent = "පිවිසෙමින්...";

    try {
        await signInWithEmailAndPassword(auth, email, password);
        loginMessage.textContent = "";
    } catch (error) {
        console.error(error);
        loginMessage.textContent = "Email හෝ Password වැරදියි.";
    }
});

// Login state
onAuthStateChanged(auth, async (user) => {
    if (user) {
        loginPage.hidden = true;
        dashboardPage.hidden = false;
        currentView = "all";
        await loadJobs();
    } else {
        loginPage.hidden = false;
        dashboardPage.hidden = true;
    }
});

// Delete expired Trash jobs
async function removeExpiredJobs(snapshot) {
    const now = Date.now();

    for (const jobDoc of snapshot.docs) {
        const job = jobDoc.data();

        if (job.isDeleted !== true || !job.deletedAt) {
            continue;
        }

        const deletedTime = job.deletedAt.toMillis
            ? job.deletedAt.toMillis()
            : new Date(job.deletedAt).getTime();

        if (Number.isFinite(deletedTime) &&
            now - deletedTime >= FIVE_DAYS) {

            await deleteDoc(doc(db, "jobs", jobDoc.id));
        }
    }
}

// Load and display jobs
async function loadJobs() {
    jobsList.replaceChildren();
    jobsList.textContent = "Loading...";

    try {
        const jobsQuery = query(
            collection(db, "jobs"),
            orderBy("createdAt", "desc")
        );

        let snapshot = await getDocs(jobsQuery);

        await removeExpiredJobs(snapshot);

        snapshot = await getDocs(jobsQuery);

        const activeJobs = [];
        const deletedJobs = [];

        snapshot.forEach((jobDoc) => {
            const job = jobDoc.data();

            const item = {
                id: jobDoc.id,
                data: job
            };

            if (job.isDeleted === true) {
                deletedJobs.push(item);
            } else {
                activeJobs.push(item);
            }
        });

        const newJobs = activeJobs.filter(
            item => item.data.status !== "සම්පූර්ණයි"
        );

        const completedJobs = activeJobs.filter(
            item => item.data.status === "සම්පූර්ණයි"
        );

        document.getElementById("totalJobs").textContent =
            activeJobs.length;

        document.getElementById("newJobs").textContent =
            newJobs.length;

        document.getElementById("completedJobs").textContent =
            completedJobs.length;

        document.getElementById("trashCount").textContent =
            deletedJobs.length;

        let selectedJobs = [];
        let heading = "";

        if (currentView === "all") {
            selectedJobs = activeJobs;
            heading = "සියලුම ඉල්ලීම්";
        } else if (currentView === "new") {
            selectedJobs = newJobs;
            heading = "අලුත් ඉල්ලීම්";
        } else if (currentView === "completed") {
            selectedJobs = completedJobs;
            heading = "අවසන් කළ ඉල්ලීම්";
        } else if (currentView === "trash") {
            selectedJobs = deletedJobs;
            heading = "ඉවතලූ ඉල්ලීම්";
        }

        document.getElementById("jobsHeading").textContent = heading;

        jobsList.replaceChildren();

        if (selectedJobs.length === 0) {
            jobsList.textContent = "ඉල්ලීම් නැත.";
            return;
        }

        selectedJobs.forEach((item) => {
            const job = item.data;
            const jobId = item.id;

            const card = document.createElement("div");
            card.className = "job-card";

            const details = document.createElement("div");

            const fields = [
                ["නම", job.customerName],
                ["දුරකථන අංකය", job.phone],
                ["ගම", job.town],
                ["සේවාව", job.jobType],
                ["විස්තර", job.description || "විස්තර නැත"],
                ["තත්ත්වය", job.status]
            ];

            fields.forEach(([label, value]) => {
                const line = document.createElement("p");

                line.textContent = `${label}: ${value || "-"}`;

                if (label === "දුරකථන අංකය" && value) {
                    const callLink = document.createElement("a");

                    const safePhone = String(value).replace(/[^\d+]/g, "");

                    callLink.href = `tel:${safePhone}`;
                    callLink.textContent = " 📞 Call";
                    callLink.style.display = "inline-block";
                    callLink.style.marginLeft = "10px";
                    callLink.style.color = "#16a34a";
                    callLink.style.fontWeight = "bold";
                    callLink.style.textDecoration = "none";

                    line.appendChild(callLink);
                }

                details.appendChild(line);
            });

            card.appendChild(details);

            if (currentView === "trash") {

                const restoreButton = document.createElement("button");
                restoreButton.type = "button";
                restoreButton.textContent = "Restore";

                restoreButton.addEventListener("click", async () => {
                    restoreButton.disabled = true;

                    try {
                        await updateDoc(doc(db, "jobs", jobId), {
                            isDeleted: false,
                            deletedAt: null
                        });

                        await loadJobs();
                    } catch (error) {
                        console.error(error);
                        alert("Restore කිරීම අසාර්ථකයි.");
                        restoreButton.disabled = false;
                    }
                });

                card.appendChild(restoreButton);

                const permanentButton = document.createElement("button");
                permanentButton.type = "button";
                permanentButton.textContent = "Permanently Delete";
                permanentButton.style.background = "red";
                permanentButton.style.color = "white";

                permanentButton.addEventListener("click", async () => {
                    if (!confirm("මෙම Job එක සදහටම මකන්නද?")) return;

                    permanentButton.disabled = true;

                    try {
                        await deleteDoc(doc(db, "jobs", jobId));
                        await loadJobs();
                    } catch (error) {
                        console.error(error);
                        alert("මැකීම අසාර්ථකයි.");
                        permanentButton.disabled = false;
                    }
                });

                card.appendChild(permanentButton);

            } else {

                const deleteButton = document.createElement("button");
                deleteButton.type = "button";
                deleteButton.textContent = "Delete Job";
                deleteButton.style.background = "red";
                deleteButton.style.color = "white";

                deleteButton.addEventListener("click", async () => {
                    if (!confirm("මෙම Job එක ඉවතලූ ඉල්ලීම් වෙත යවන්නද?")) {
                        return;
                    }

                    deleteButton.disabled = true;

                    try {
                        await updateDoc(doc(db, "jobs", jobId), {
                            isDeleted: true,
                            deletedAt: serverTimestamp()
                        });

                        await loadJobs();
                    } catch (error) {
                        console.error(error);
                        alert("Job එක ඉවතලීමට නොහැකි වුණා.");
                        deleteButton.disabled = false;
                    }
                });

                card.appendChild(deleteButton);

                if (job.status !== "සම්පූර්ණයි") {
                    const completeButton = document.createElement("button");
                    completeButton.type = "button";
                    completeButton.textContent = "වැඩ අවසන් කරන්න";

                    completeButton.addEventListener("click", async () => {
                        completeButton.disabled = true;

                        try {
                            await updateDoc(doc(db, "jobs", jobId), {
                                status: "සම්පූර්ණයි"
                            });

                            await loadJobs();
                        } catch (error) {
                            console.error(error);
                            alert("යාවත්කාලීන කිරීම අසාර්ථකයි.");
                            completeButton.disabled = false;
                        }
                    });

                    card.appendChild(completeButton);
                }
            }

            jobsList.appendChild(card);
        });

    } catch (error) {
        console.error(error);
        jobsList.textContent = "ඉල්ලීම් ලබාගැනීමට නොහැකි වුණා.";
    }
}

// Dashboard buttons
allJobsBtn.addEventListener("click", () => {
    currentView = "all";
    loadJobs();
});

newJobsBtn.addEventListener("click", () => {
    currentView = "new";
    loadJobs();
});

completedJobsBtn.addEventListener("click", () => {
    currentView = "completed";
    loadJobs();
});

trashBtn.addEventListener("click", () => {
    currentView = "trash";
    loadJobs();
});

// Log Out
document.getElementById("logoutBtn").addEventListener("click", async () => {
    await signOut(auth);
});
