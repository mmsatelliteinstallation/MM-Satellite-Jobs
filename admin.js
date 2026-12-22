
import { auth, db } from "./firebase.js";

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
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const loginPage = document.getElementById("loginPage");
const dashboardPage = document.getElementById("dashboardPage");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const jobsList = document.getElementById("jobsList");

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
        loginMessage.textContent = "Email හෝ Password වැරදියි.";
    }
});

// Authentication
onAuthStateChanged(auth, async (user) => {
    if (user) {
        loginPage.hidden = true;
        dashboardPage.hidden = false;
        await loadJobs();
    } else {
        loginPage.hidden = false;
        dashboardPage.hidden = true;
    }
});

// Expired Trash jobs permanently delete
async function removeExpiredJobs(snapshot) {
    const now = Date.now();

    for (const jobDoc of snapshot.docs) {
        const job = jobDoc.data();

        if (!job.isDeleted || !job.deletedAt) continue;

        const deletedTime = job.deletedAt.toDate().getTime();

        if (now - deletedTime >= FIVE_DAYS) {
            await deleteDoc(doc(db, "jobs", jobDoc.id));
        }
    }
}

// Load jobs
async function loadJobs() {
    jobsList.replaceChildren();

    try {
        const jobsQuery = query(
            collection(db, "jobs"),
            orderBy("createdAt", "desc")
        );

        let snapshot = await getDocs(jobsQuery);

        // Remove expired jobs
        await removeExpiredJobs(snapshot);

        // Get updated list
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

        // Update counters
        document.getElementById("totalJobs").textContent =
            activeJobs.length;

        document.getElementById("newJobs").textContent =
            newJobs.length;

        document.getElementById("completedJobs").textContent =
            completedJobs.length;

        document.getElementById("trashCount").textContent =
            deletedJobs.length;

        // Display selected view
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
                details.appendChild(line);
            });

            card.appendChild(details);

            if (currentView === "trash") {

                // Restore button
                const restoreButton = document.createElement("button");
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
                        alert("Restore කිරීම අසාර්ථකයි.");
                        restoreButton.disabled = false;
                        console.error(error);
                    }
                });

                card.appendChild(restoreButton);

                // Permanently delete button
                const permanentButton = document.createElement("button");
                permanentButton.textContent = "Permanently Delete";
                permanentButton.style.background = "red";
                permanentButton.style.color = "white";

                permanentButton.addEventListener("click", async () => {
                    if (!confirm("මෙම Job එක සදහටම මකන්නද?")) return;

                    try {
                        await deleteDoc(doc(db, "jobs", jobId));
                        await loadJobs();
                    } catch (error) {
                        alert("මැකීම අසාර්ථකයි.");
                        console.error(error);
                    }
                });

                card.appendChild(permanentButton);

            } else {

                // Move to Trash button
                const deleteButton = document.createElement("button");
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
                        alert("Job එක ඉවතලීමට නොහැකි වුණා.");
                        deleteButton.disabled = false;
                        console.error(error);
                    }
                });

                card.appendChild(deleteButton);

                // Complete job button
                if (job.status !== "සම්පූර්ණයි") {
                    const completeButton = document.createElement("button");
                    completeButton.textContent = "වැඩ අවසන් කරන්න";

                    completeButton.addEventListener("click", async () => {
                        completeButton.disabled = true;

                        try {
                            await updateDoc(doc(db, "jobs", jobId), {
                                status: "සම්පූර්ණයි"
                            });

                            await loadJobs();
                        } catch (error) {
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

// Top dashboard buttons
document.getElementById("allJobsBtn").addEventListener("click", async () => {
    currentView = "all";
    await loadJobs();
});

document.getElementById("newJobsBtn").addEventListener("click", async () => {
    currentView = "new";
    await loadJobs();
});

document.getElementById("completedJobsBtn").addEventListener("click", async () => {
    currentView = "completed";
    await loadJobs();
});

document.getElementById("trashBtn").addEventListener("click", async () => {
    currentView = "trash";
    await loadJobs();
});

// Log Out
document.getElementById("logoutBtn").addEventListener("click", async () => {
    await signOut(auth);
});
