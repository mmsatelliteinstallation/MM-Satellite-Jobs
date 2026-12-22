
import { db } from "./firebase.js";

import {
    collection,
    addDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const jobForm = document.getElementById("jobForm");
const message = document.getElementById("message");

jobForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const submitButton = jobForm.querySelector("button");
    submitButton.disabled = true;
    submitButton.textContent = "යොමු කරමින්...";

    const job = {
        customerName: document.getElementById("customerName").value.trim(),
        phone: document.getElementById("phone").value.trim(),
        town: document.getElementById("town").value.trim(),
        jobType: document.getElementById("jobType").value,
        description: document.getElementById("description").value.trim(),
        status: "අලුත් ඉල්ලීමක්",
        createdAt: serverTimestamp()
    };

    try {
        await addDoc(collection(db, "jobs"), job);

        message.textContent = "ඔබගේ ඉල්ලීම සාර්ථකව යොමු කළා. ස්තූතියි!";
        message.style.color = "green";

        jobForm.reset();

    } catch (error) {
        console.error("Firebase Error:", error);

        message.textContent = "ඉල්ලීම යොමු කිරීමට නොහැකි වුණා. නැවත උත්සාහ කරන්න.";
        message.style.color = "red";
    }

    submitButton.disabled = false;
    submitButton.textContent = "ඉල්ලීම යොමු කරන්න";
});

