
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

// HTML elements
const loginPage = document.getElementById("loginPage");
const dashboardPage = document.getElementById("dashboardPage");
const jobsPage = document.getElementById("jobsPage");

const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const jobsList = document.getElementById("jobsList");

const allJobsBtn = document.getElementById("allJobsBtn");
const newJobsBtn = document.getElementById("newJobsBtn");
const pendingJobsBtn = document.getElementById("pendingJobsBtn");
const completedJobsBtn = document.getElementById("completedJobsBtn");
const trashBtn = document.getElementById("trashBtn");

const backToDashboardBtn =
    document.getElementById("backToDashboardBtn");

let currentView = "new";
let jobsRefreshTimer = null;
let loadInProgress = false;
let loadAgain = false;

// Previously known new Job IDs
let knownNewJobIds = new Set(
    JSON.parse(localStorage.getItem("knownNewJobIds") || "[]")
);

// Already notified pending jobs
let notifiedPendingJobs = new Set(
    JSON.parse(localStorage.getItem("notifiedPendingJobs") || "[]")
);

const FIVE_DAYS = 5 * 24 * 60 * 60 * 1000;

// Job stage
function getJobStage(job) {
    if (job.status === "සම්පූර්ණයි") return "completed";
    if (job.jobStage === "pending") return "pending";
    return "new";
}

// Show notification at TOP of screen
function showJobNotifications(message) {
    let area = document.getElementById("jobNotifications");

    if (!area) {
        area = document.createElement("div");
        area.id = "jobNotifications";

        area.style.position = "fixed";
        area.style.top = "15px";
        area.style.left = "50%";
        area.style.transform = "translateX(-50%)";
        area.style.width = "90%";
        area.style.maxWidth = "450px";
        area.style.zIndex = "99999";

        document.body.appendChild(area);
    }

    area.replaceChildren();

    const box = document.createElement("div");

    box.textContent = message;
    box.style.background = "#e0f2fe";
    box.style.color = "#075985";
    box.style.padding = "15px";
    box.style.borderRadius = "12px";
    box.style.fontWeight = "bold";
    box.style.textAlign = "center";
    box.style.boxShadow = "0 4px 15px rgba(0,0,0,0.2)";

    area.appendChild(box);

    setTimeout(() => {
        area.replaceChildren();
    }, 5000);
}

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
        jobsPage.hidden = true;

        currentView = "new";

        await loadJobs();

        if (jobsRefreshTimer) {
            clearInterval(jobsRefreshTimer);
        }

        jobsRefreshTimer = setInterval(() => {
            loadJobs();
        }, 30000);

    } else {
        loginPage.hidden = false;
        dashboardPage.hidden = true;
        jobsPage.hidden = true;

        if (jobsRefreshTimer) {
            clearInterval(jobsRefreshTimer);
            jobsRefreshTimer = null;
        }
    }
});

// Remove expired Trash jobs
async function removeExpiredJobs(snapshot) {
    const now = Date.now();

    for (const jobDoc of snapshot.docs) {
        const job = jobDoc.data();

        if (job.isDeleted !== true || !job.deletedAt) continue;

        const deletedTime = job.deletedAt.toMillis
            ? job.deletedAt.toMillis()
            : new Date(job.deletedAt).getTime();

        if (
            Number.isFinite(deletedTime) &&
            now - deletedTime >= FIVE_DAYS
        ) {
            await deleteDoc(doc(db, "jobs", jobDoc.id));
        }
    }
}

// Create job information
function createJobDetails(job) {
    const details = document.createElement("div");

    const fields = [
        ["නම", job.customerName],
        ["දුරකථන අංකය", job.phone],
        ["ගම", job.town],
        ["සේවාව", job.jobType],
        ["විස්තර", job.description || "විස්තර නැත"],
        ["තත්ත්වය", job.status || "අලුත් ඉල්ලීම"]
    ];

    fields.forEach(([label, value]) => {
        const line = document.createElement("p");

        line.textContent = `${label}: ${value || "-"}`;

        if (label === "දුරකථන අංකය" && value) {
            const callLink = document.createElement("a");

            const safePhone = String(value).replace(/[^\d+]/g, "");

            callLink.href = `tel:${safePhone}`;
            callLink.textContent = " 📞 Call";
            callLink.style.marginLeft = "10px";
            callLink.style.color = "#16a34a";
            callLink.style.fontWeight = "bold";
            callLink.style.textDecoration = "none";

            line.appendChild(callLink);
        }

        details.appendChild(line);
    });

    if (job.jobStage === "pending" && job.scheduledDate) {
        const dateLine = document.createElement("p");

        dateLine.textContent = `නියම කළ දිනය: ${job.scheduledDate}`;
        dateLine.style.fontWeight = "bold";

        details.appendChild(dateLine);
    }

    if (job.status === "සම්පූර්ණයි" && job.completionNote) {
        const note = document.createElement("p");

        note.textContent = `වැඩ කළ ආකාරය: ${job.completionNote}`;
        note.style.color = "#07549b";
        note.style.fontWeight = "bold";

        details.appendChild(note);
    }

    return details;
}

// Complete a job
async function completeJob(jobId, noteInput, button) {
    button.disabled = true;

    try {
        await updateDoc(doc(db, "jobs", jobId), {
            status: "සම්පූර්ණයි",
            jobStage: "completed",
            completionNote: noteInput.value.trim(),
            completedAt: serverTimestamp()
        });

        await loadJobs();

    } catch (error) {
        console.error(error);
        alert("යාවත්කාලීන කිරීම අසාර්ථකයි.");
        button.disabled = false;
    }
}

// Move job to pending
async function sendToPending(jobId, dateInput, button) {
    if (!dateInput.value) {
        alert("කරුණාකර වැඩ කරන දිනය තෝරන්න.");
        return;
    }

    button.disabled = true;

    try {
        await updateDoc(doc(db, "jobs", jobId), {
            jobStage: "pending",
            scheduledDate: dateInput.value
        });

        await loadJobs();

    } catch (error) {
        console.error(error);
        alert("පොරොත්තු ඉල්ලීම් වෙත යැවීමට නොහැකි වුණා.");
        button.disabled = false;
    }
}

// Move job to Trash
async function moveToTrash(jobId, button) {
    if (!confirm("මෙම Job එක ඉවතලූ ඉල්ලීම් වෙත යවන්නද?")) {
        return;
    }

    button.disabled = true;

    try {
        await updateDoc(doc(db, "jobs", jobId), {
            isDeleted: true,
            deletedAt: serverTimestamp()
        });

        await loadJobs();

    } catch (error) {
        console.error(error);
        alert("Job එක ඉවතලීමට නොහැකි වුණා.");
        button.disabled = false;
    }
}

// Restore job
async function restoreJob(jobId, button) {
    button.disabled = true;

    try {
        await updateDoc(doc(db, "jobs", jobId), {
            isDeleted: false,
            deletedAt: null
        });

        await loadJobs();

    } catch (error) {
        console.error(error);
        alert("Restore කිරීම අසාර්ථකයි.");
        button.disabled = false;
    }
}

// Permanently delete job
async function permanentlyDeleteJob(jobId, button) {
    if (!confirm("මෙම Job එක සදහටම මකන්නද?")) {
        return;
    }

    button.disabled = true;

    try {
        await deleteDoc(doc(db, "jobs", jobId));
        await loadJobs();

    } catch (error) {
        console.error(error);
        alert("මැකීම අසාර්ථකයි.");
        button.disabled = false;
    }
}

// Render job card
function renderJobCard(item) {
    const job = item.data;
    const jobId = item.id;

    const card = document.createElement("div");
    card.className = "job-card";

    card.appendChild(createJobDetails(job));

    if (currentView === "trash") {

        const restoreButton = document.createElement("button");

        restoreButton.type = "button";
        restoreButton.textContent = "Restore";

        restoreButton.addEventListener("click", () => {
            restoreJob(jobId, restoreButton);
        });

        card.appendChild(restoreButton);

        const permanentButton = document.createElement("button");

        permanentButton.type = "button";
        permanentButton.textContent = "Permanently Delete";
        permanentButton.style.background = "red";
        permanentButton.style.color = "white";

        permanentButton.addEventListener("click", () => {
            permanentlyDeleteJob(jobId, permanentButton);
        });

        card.appendChild(permanentButton);

    } else {

        const stage = getJobStage(job);

        if (stage === "new") {
            const dateInput = document.createElement("input");

            dateInput.type = "date";
            dateInput.style.display = "block";
            dateInput.style.marginTop = "10px";
            dateInput.style.padding = "8px";

            card.appendChild(dateInput);

            const pendingButton = document.createElement("button");

            pendingButton.type = "button";
            pendingButton.textContent = "පොරොත්තු වෙත යවන්න";

            pendingButton.addEventListener("click", () => {
                sendToPending(jobId, dateInput, pendingButton);
            });

            card.appendChild(pendingButton);
        }

        if (stage !== "completed") {
            const noteInput = document.createElement("textarea");

            noteInput.placeholder = "වැඩ කළ ආකාරය මෙහි ලියන්න (අනිවාර්ය නැත)";
            noteInput.rows = 3;
            noteInput.style.width = "100%";
            noteInput.style.marginTop = "10px";

            card.appendChild(noteInput);

            const completeButton = document.createElement("button");

            completeButton.type = "button";
            completeButton.textContent = "වැඩ අවසන් කරන්න";

            completeButton.addEventListener("click", () => {
                completeJob(jobId, noteInput, completeButton);
            });

            card.appendChild(completeButton);
        }

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.textContent = "Delete Job";
        deleteButton.style.background = "red";
        deleteButton.style.color = "white";

        deleteButton.addEventListener("click", () => {
            moveToTrash(jobId, deleteButton);
        });

        card.appendChild(deleteButton);
    }

    jobsList.appendChild(card);
}

// Detect new jobs and notify once
function checkNewJobs(newJobs) {
    const currentNewJobIds = newJobs.map(item => item.id);

    const savedIds = localStorage.getItem("knownNewJobIds");

    if (savedIds !== null) {
        const unseenJobs = currentNewJobIds.filter(
            id => !knownNewJobIds.has(id)
        );

        if (unseenJobs.length > 0) {
            showJobNotifications(
                `🔔 අලුත් Job ${unseenJobs.length}ක් ලැබී ඇත!`
            );
        }
    }

    currentNewJobIds.forEach(id => {
        knownNewJobIds.add(id);
    });

    localStorage.setItem(
        "knownNewJobIds",
        JSON.stringify([...knownNewJobIds])
    );
}

// Check pending jobs scheduled for today
function checkDuePendingJobs(pendingJobs) {
    const today = new Date();

    const todayString =
        `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    pendingJobs.forEach(item => {
        const job = item.data;
        const jobId = item.id;

        if (job.scheduledDate !== todayString) return;

        const notificationKey = `${jobId}_${todayString}`;

        if (notifiedPendingJobs.has(notificationKey)) return;

        showJobNotifications(
            `🔔 අද වැඩ කිරීමට නියමිත Job එකක් තිබේ! ${job.customerName || ""}`
        );

        notifiedPendingJobs.add(notificationKey);

        localStorage.setItem(
            "notifiedPendingJobs",
            JSON.stringify([...notifiedPendingJobs])
        );
    });
}

// Load jobs
async function loadJobs() {
    if (loadInProgress) {
        loadAgain = true;
        return;
    }

    loadInProgress = true;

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
            item => getJobStage(item.data) === "new"
        );

        const pendingJobs = activeJobs.filter(
            item => getJobStage(item.data) === "pending"
        );

        const completedJobs = activeJobs.filter(
            item => getJobStage(item.data) === "completed"
        );

        // Dashboard counts
        document.getElementById("totalJobs").textContent =
            activeJobs.length;

        document.getElementById("newJobs").textContent =
            newJobs.length;

        document.getElementById("pendingJobs").textContent =
            pendingJobs.length;

        document.getElementById("completedJobs").textContent =
            completedJobs.length;

        document.getElementById("trashCount").textContent =
            deletedJobs.length;

        // Notifications
        checkNewJobs(newJobs);
        checkDuePendingJobs(pendingJobs);

        // Select view
        let selectedJobs = [];
        let heading = "";

        if (currentView === "all") {
            selectedJobs = activeJobs;
            heading = "සියලුම ඉල්ලීම්";

        } else if (currentView === "new") {
            selectedJobs = newJobs;
            heading = "අලුත් ඉල්ලීම්";

        } else if (currentView === "pending") {
            selectedJobs = pendingJobs;
            heading = "පොරොත්තු ඉල්ලීම්";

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

        // Group pending jobs by scheduled date
        if (currentView === "pending") {
            selectedJobs.sort((a, b) =>
                String(a.data.scheduledDate || "")
                    .localeCompare(String(b.data.scheduledDate || ""))
            );

            let previousDate = null;

            selectedJobs.forEach((item) => {
                const date = item.data.scheduledDate || "දිනයක් නැත";

                if (date !== previousDate) {
                    const dateHeading = document.createElement("h3");

                    dateHeading.textContent = `📅 ${date}`;

                    jobsList.appendChild(dateHeading);

                    previousDate = date;
                }

                renderJobCard(item);
            });

            return;
        }

        selectedJobs.forEach(renderJobCard);

    } catch (error) {
        console.error(error);
        jobsList.textContent = "ඉල්ලීම් ලබාගැනීමට නොහැකි වුණා.";

    } finally {
        loadInProgress = false;

        if (loadAgain) {
            loadAgain = false;
            loadJobs();
        }
    }
}

// Open selected jobs list
function openJobsView(view) {
    currentView = view;

    dashboardPage.hidden = true;
    jobsPage.hidden = false;

    loadJobs();
}

// Dashboard buttons
allJobsBtn.addEventListener("click", () => {
    openJobsView("all");
});

newJobsBtn.addEventListener("click", () => {
    openJobsView("new");
});

pendingJobsBtn.addEventListener("click", () => {
    openJobsView("pending");
});

completedJobsBtn.addEventListener("click", () => {
    openJobsView("completed");
});

trashBtn.addEventListener("click", () => {
    openJobsView("trash");
});

// Return to dashboard
backToDashboardBtn.addEventListener("click", () => {
    jobsPage.hidden = true;
    dashboardPage.hidden = false;
});

// Log Out
document.getElementById("logoutBtn").addEventListener("click", async () => {
    await signOut(auth);
});
