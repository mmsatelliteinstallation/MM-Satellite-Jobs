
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
    orderBy
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const loginPage = document.getElementById("loginPage");
const dashboardPage = document.getElementById("dashboardPage");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const jobsList = document.getElementById("jobsList");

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

async function loadJobs() {
    jobsList.replaceChildren();

    try {
        const jobsQuery = query(
            collection(db, "jobs"),
            orderBy("createdAt", "desc")
        );

        const snapshot = await getDocs(jobsQuery);

        let total = 0;
        let newCount = 0;
        let completedCount = 0;

        snapshot.forEach((jobDoc) => {
            const job = jobDoc.data();
            total++;

            if (job.status === "සම්පූර්ණයි") {
                completedCount++;
            } else {
                newCount++;
            }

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
const deleteButton = document.createElement("button");

deleteButton.textContent = "Delete Job";

deleteButton.style.background = "red";
deleteButton.style.color = "white";

deleteButton.addEventListener("click", async () => {

    const answer = confirm("මෙම Job එක මකන්නද?");

    if (!answer) return;

    try {
        await deleteDoc(doc(db, "jobs", jobDoc.id));

        alert("Job එක සාර්ථකව මැකුවා!");

        await loadJobs();

    } catch (error) {
        alert("Job එක මැකීමට නොහැකි වුණා.");
        console.error(error);
    }

});

card.appendChild(deleteButton);
            if (job.status !== "සම්පූර්ණයි") {
                const button = document.createElement("button");
                button.textContent = "වැඩ අවසන් කරන්න";

                button.addEventListener("click", async () => {
                    button.disabled = true;

                    try {
                        await updateDoc(
                            doc(db, "jobs", jobDoc.id),
                            { status: "සම්පූර්ණයි" }
                        );

                        await loadJobs();
                    } catch (error) {
                        alert("යාවත්කාලීන කිරීම අසාර්ථකයි.");
                        button.disabled = false;
                    }
                });

                card.appendChild(button);
            }

            jobsList.appendChild(card);
        });

        document.getElementById("totalJobs").textContent = total;
        document.getElementById("newJobs").textContent = newCount;
        document.getElementById("completedJobs").textContent = completedCount;

        if (total === 0) {
            jobsList.textContent = "තවමත් ඉල්ලීම් ලැබී නැහැ.";
        }

    } catch (error) {
        console.error(error);
        jobsList.textContent = "ඉල්ලීම් ලබාගැනීමට නොහැකි වුණා.";
    }
}

document.getElementById("logoutBtn").addEventListener("click", async () => {
    await signOut(auth);
});
