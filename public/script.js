// ==========================================
// FIREBASE AUTHENTICATION
// ==========================================

import {
  auth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  sendEmailVerification
} from "./firebase-config.js";


async function apiFetch(url, options = {}) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in to continue.");
  }

  const token = await user.getIdToken();

  const headers = new Headers(options.headers || {});

  headers.set("Authorization", `Bearer ${token}`);

  return fetch(url, {
    ...options,
    headers
  });
}
// ==========================================
// MEDTRACKER - ELEMENTS
// ==========================================

const medicationForm = document.getElementById("medicationForm");
const formMessage = document.getElementById("formMessage");
const submitButton = document.getElementById("submitButton");

const inventoryList = document.getElementById("inventoryList");
const inventoryMessage = document.getElementById("inventoryMessage");
const refreshButton = document.getElementById("refreshInventory");

// Medication type filter
const medicationTypeFilter = document.getElementById(
  "medicationTypeFilter"
);

// Store all medications retrieved from MongoDB
let allMedications = [];

const totalMedications = document.getElementById("totalMedications");
const lowStockCount = document.getElementById("lowStockCount");
const expiredCount = document.getElementById("expiredCount");

// Edit medication pop-up elements
const editModal = document.getElementById("editModal");
const editMedicationForm = document.getElementById("editMedicationForm");
const editFormMessage = document.getElementById("editFormMessage");
const cancelEditButton = document.getElementById("cancelEditButton");
const saveEditButton = document.getElementById("saveEditButton");
const currentMedicationImage = document.getElementById("currentMedicationImage");


// ==========================================
// HELPER FUNCTIONS
// ==========================================

// Prevent medication information from being
// interpreted as HTML.

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return entities[character];
  });
}


// Format dates for display.

function formatDate(dateValue) {
  const date = new Date(dateValue);

  return date.toLocaleDateString("en-CA", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}


// Compare expiry dates using calendar days.

function getDateDifference(expiryDate) {
  const today = new Date();
  const expiry = new Date(expiryDate);

  today.setHours(0, 0, 0, 0);
  expiry.setHours(0, 0, 0, 0);

  return Math.ceil(
    (expiry - today) / (1000 * 60 * 60 * 24)
  );
}


// ==========================================
// MEDICATION STATUS
// ==========================================

function getMedicationStatus(medication) {
  const daysUntilExpiry = getDateDifference(
    medication.expiryDate
  );

  const isExpired = daysUntilExpiry < 0;

  const isLowStock =
    medication.quantity <= medication.lowStockThreshold;

  const isExpiringSoon =
    daysUntilExpiry >= 0 && daysUntilExpiry <= 30;

  if (isExpired) {
    return {
      label: "Expired",
      className: "status-expired"
    };
  }

  if (isLowStock) {
    return {
      label: "Low stock",
      className: "status-low-stock"
    };
  }

  if (isExpiringSoon) {
    return {
      label: "Expiring soon",
      className: "status-expiring"
    };
  }

  return {
    label: "In stock",
    className: "status-in-stock"
  };
}

// ==========================================
// FILTER MEDICATIONS BY TYPE
// ==========================================

function filterMedications() {

  const selectedType = medicationTypeFilter.value;

  let filteredMedications = allMedications;

  if (selectedType !== "all") {
    filteredMedications = allMedications.filter(
      (medication) =>
        medication.medicationType === selectedType
    );
  }

  displayMedications(filteredMedications);
}

// Listen for filter changes
medicationTypeFilter.addEventListener("change", filterMedications);

// ==========================================
// DISPLAY MEDICATION CARDS
// ==========================================

function displayMedications(medications) {

  inventoryList.innerHTML = "";

  if (medications.length === 0) {
    inventoryList.innerHTML = `
      <p id="inventoryMessage">
        No medications found. Add your first medication above!
      </p>
    `;

    return;
  }

  medications.forEach((medication) => {

    const status = getMedicationStatus(medication);

    const imageURL = medication.medicationImage?.url;

    const imageHTML = imageURL
      ? `
        <img
          src="${escapeHTML(imageURL)}"
          alt="${escapeHTML(medication.medicationName)}"
          class="medication-image"
        >
      `
      : `
        <div class="medication-image"
             role="img"
             aria-label="No medication photo available">
          <span>No photo</span>
        </div>
      `;

    const card = document.createElement("article");

    card.className = "medication-card";

    card.innerHTML = `
      ${imageHTML}

      <div class="medication-details">

        <h3>${escapeHTML(medication.medicationName)}</h3>

        <p>
          <strong>Type:</strong>
          ${escapeHTML(medication.medicationType)}
        </p>

        <p>
          <strong>Quantity:</strong>
          ${escapeHTML(medication.quantity)}
          ${escapeHTML(medication.unit)}
        </p>

        <p>
          <strong>Expiry:</strong>
          ${formatDate(medication.expiryDate)}
        </p>

        ${
          medication.description
            ? `<p><strong>Notes:</strong>
               ${escapeHTML(medication.description)}</p>`
            : ""
        }

<span class="medication-status ${status.className}">
  ${status.label}
</span>

<div class="medication-actions">

  <button
    type="button"
    class="record-usage-button"
    data-id="${escapeHTML(medication._id)}"
  >
    Record usage
  </button>

  <button
    type="button"
    class="edit-medication-button"
    data-id="${escapeHTML(medication._id)}"
  >
    Edit medication
  </button>

<button
  class="delete-medication-button"
  data-id="${medication._id}"
  type="button"
>
  Delete
</button>

</div>

      </div>
    `;

    inventoryList.appendChild(card);

  });
}


// ==========================================
// UPDATE INVENTORY SUMMARY
// ==========================================

function updateInventorySummary(medications) {

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const lowStock = medications.filter((medication) => {
    return medication.quantity <= medication.lowStockThreshold;
  });

  const expired = medications.filter((medication) => {
    return getDateDifference(medication.expiryDate) < 0;
  });

  totalMedications.textContent = medications.length;
  lowStockCount.textContent = lowStock.length;
  expiredCount.textContent = expired.length;
}


// ==========================================
// LOAD MEDICATIONS FROM MONGODB
// ==========================================

async function loadInventory() {

  inventoryList.innerHTML = "<p>Loading inventory...</p>";

  refreshButton.disabled = true;
  refreshButton.textContent = "Loading...";

  try {

    const response = await apiFetch("/api/medications");

    if (!response.ok) {
      throw new Error("Unable to load your medication inventory.");
    }

    const medications = await response.json();

// Save all medications for filtering
allMedications = medications;

// Update summary using the complete inventory
updateInventorySummary(allMedications);

// Display medications according to selected filter
filterMedications();

  } catch (error) {

    console.error("Inventory error:", error);

    inventoryList.innerHTML = `
      <p class="error">
        Unable to load medications. Please try again.
      </p>
    `;

  } finally {

    refreshButton.disabled = false;
    refreshButton.textContent = "Refresh";

  }
}


// ==========================================
// ADD NEW MEDICATION
// ==========================================

medicationForm.addEventListener("submit", async (event) => {

  event.preventDefault();

  formMessage.textContent = "";
  formMessage.className = "";

  // Check image size

  const imageInput = document.getElementById("medicationImage");
  const image = imageInput.files[0];

  if (image && image.size > 5 * 1024 * 1024) {

    formMessage.textContent =
      "Your image must be smaller than 5 MB.";

    formMessage.className = "error";

    return;
  }

  const formData = new FormData(medicationForm);

  submitButton.disabled = true;
  submitButton.textContent = "Saving medication...";

  try {

    const response = await apiFetch("/api/medications", {
      method: "POST",
      body: formData
    });

    const responseText = await response.text();

    let result;

    try {
      result = responseText ? JSON.parse(responseText) : {};
    } catch (error) {
      throw new Error(
        "The server returned an unexpected response."
      );
    }

    if (!response.ok) {
      throw new Error(
        result.message || "Unable to save medication."
      );
    }

    // Show confirmation

    formMessage.textContent =
      "Medication added successfully!";

    formMessage.className = "success";

    // Clear form

    medicationForm.reset();

    // Refresh inventory automatically

    await loadInventory();

  } catch (error) {

    console.error("Error:", error);

    formMessage.textContent = error.message;
    formMessage.className = "error";

  } finally {

    submitButton.disabled = false;
    submitButton.textContent = "Add to inventory";

  }

});


// ==========================================
// REFRESH INVENTORY BUTTON
// ==========================================

refreshButton.addEventListener("click", loadInventory);


// ==========================================
// LOAD INVENTORY WHEN PAGE OPENS
// ==========================================


// ==========================================
// FIREBASE AUTHENTICATION
// ==========================================

// Get authentication elements
const authSection = document.getElementById("authSection");
const dashboardSection = document.getElementById("dashboardSection");

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

const loginMessage = document.getElementById("loginMessage");
const registerMessage = document.getElementById("registerMessage");

const loginSection = document.getElementById("loginSection");
const registerSection = document.getElementById("registerSection");

const showRegisterButton = document.getElementById("showRegisterButton");
const showLoginButton = document.getElementById("showLoginButton");
const forgotPasswordButton = document.getElementById("forgotPasswordButton");
const logoutButton = document.getElementById("logoutButton");


// Switch to registration form
showRegisterButton.addEventListener("click", () => {
  loginSection.hidden = true;
  registerSection.hidden = false;

  loginMessage.textContent = "";
  registerMessage.textContent = "";
});


// Switch to login form
showLoginButton.addEventListener("click", () => {
  registerSection.hidden = true;
  loginSection.hidden = false;

  loginMessage.textContent = "";
  registerMessage.textContent = "";
});


// REGISTER
// ==========================================
// REGISTER NEW USER
// ==========================================

registerForm.addEventListener("submit", async (event) => {

  event.preventDefault();

  const username = document
    .getElementById("registerUsername")
    .value
    .trim();

  const email = document
    .getElementById("registerEmail")
    .value
    .trim();

  const password = document
    .getElementById("registerPassword")
    .value;

  const confirmPassword = document
    .getElementById("confirmPassword")
    .value;

  registerMessage.textContent = "";
  registerMessage.className = "";

  // Validate username
  if (username.length < 2 || username.length > 30) {
    registerMessage.textContent =
      "Username must be between 2 and 30 characters.";
    registerMessage.className = "error";
    return;
  }

  // Validate passwords
  if (password !== confirmPassword) {
    registerMessage.textContent = "Passwords do not match.";
    registerMessage.className = "error";
    return;
  }

  try {

    // Create Firebase account
    const userCredential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    // Save username to Firebase profile
    await updateProfile(userCredential.user, {
      displayName: username
    });
    updateCabinetTitle(userCredential.user);

    registerMessage.textContent =
      "Account created successfully!";

    registerMessage.className = "success";

    // Reset registration form
    registerForm.reset();

  } catch (error) {

    console.error("Registration error:", error);

    registerMessage.textContent = error.message;
    registerMessage.className = "error";

  }

});


// LOGIN
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  loginMessage.textContent = "";

  try {
    await signInWithEmailAndPassword(auth, email, password);

    loginForm.reset();

  } catch (error) {
    loginMessage.textContent = error.message;
  }
});


// FORGOT PASSWORD
forgotPasswordButton.addEventListener("click", async () => {
  const email = document.getElementById("loginEmail").value.trim();

  if (!email) {
    loginMessage.textContent = "Please enter your email address first.";
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);

    loginMessage.textContent = "Password reset email sent. Check your inbox.";

  } catch (error) {
    loginMessage.textContent = error.message;
  }
});


// LOGOUT
logoutButton.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Logout error:", error);
  }
});

// ==========================================
// PERSONALIZED MEDICATION CABINET
// ==========================================

function updateCabinetTitle(user) {

  const cabinetTitle = document.getElementById("cabinetTitle");

  if (!cabinetTitle) return;

  const username = user?.displayName?.trim();

  if (username) {
    cabinetTitle.textContent =
      `${username}'s Med Cabinet`;
  } else {
    cabinetTitle.textContent = "My Med Cabinet";
  }

}

// CHECK AUTHENTICATION STATUS
onAuthStateChanged(auth, (user) => {
  if (user) {
    updateCabinetTitle(user);
    // User is signed in
    authSection.hidden = true;
    dashboardSection.hidden = false;

    // Load only this user's medications
    loadInventory();

  } else {
    // User is signed out
    authSection.hidden = false;
    dashboardSection.hidden = true;

    // Show the login form
    loginSection.hidden = false;
    registerSection.hidden = true;

    // Clear authentication messages
    loginMessage.textContent = "";
    registerMessage.textContent = "";
  }
});



// ==========================================
// EDIT MEDICATION FUNCTION
// ==========================================

// ==========================================
// EDIT MEDICATION POP-UP
// ==========================================

// Open the pop-up
function openEditModal() {
  editModal.classList.add("active");
  editModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

// Close the pop-up
function closeEditModal() {
  editModal.classList.remove("active");
  editModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";

  editMedicationForm.reset();
  editFormMessage.textContent = "";
  editFormMessage.className = "";
  currentMedicationImage.innerHTML = "";
}

// Close using Cancel
cancelEditButton.addEventListener("click", closeEditModal);

// Close if the user clicks outside the form
editModal.addEventListener("click", (event) => {
  if (event.target === editModal) {
    closeEditModal();
  }
});

// Close using Escape
document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    editModal.classList.contains("active")
  ) {
    closeEditModal();
  }
});

// Record usage pop-up elements
const usageModal = document.getElementById("usageModal");
const usageForm = document.getElementById("usageForm");
const usageFormMessage = document.getElementById("usageFormMessage");

const cancelUsageButton = document.getElementById("cancelUsageButton");
const saveUsageButton = document.getElementById("saveUsageButton");

const usageMedicationId = document.getElementById("usageMedicationId");
const usageMedicationName = document.getElementById("usageMedicationName");
const usageAvailableQuantity = document.getElementById("usageAvailableQuantity");




// ==========================================
// OPEN EDIT FORM WITH EXISTING INFORMATION
// ==========================================

inventoryList.addEventListener("click", async (event) => {

  const editButton = event.target.closest(".edit-medication-button");

  if (!editButton) return;

  const medicationId = editButton.dataset.id;

  try {

    const response = await apiFetch("/api/medications");

    if (!response.ok) {
      throw new Error("Unable to retrieve medication.");
    }

    const medications = await response.json();

    const medication = medications.find(
      (item) => item._id === medicationId
    );

    if (!medication) {
      throw new Error("Medication not found.");
    }

    // Fill in the existing medication information

    document.getElementById("editMedicationId").value =
      medication._id;

    document.getElementById("editMedicationName").value =
      medication.medicationName || "";

    document.getElementById("editMedicationType").value =
      medication.medicationType || "";

    document.getElementById("editQuantity").value =
      medication.quantity ?? "";

    document.getElementById("editUnit").value =
      medication.unit || "";

    // Configure quantity input based on medication unit

    configureQuantityInput(
      document.getElementById("editQuantity"),
      medication.unit
    );

    document.getElementById("editExpiryDate").value =
      medication.expiryDate
        ? new Date(medication.expiryDate).toISOString().slice(0, 10)
        : "";

    document.getElementById("editLowStockThreshold").value =
      medication.lowStockThreshold ?? 5;

    document.getElementById("editDescription").value =
      medication.description || "";

    // Show the existing medication photo

    if (medication.medicationImage?.url) {

      currentMedicationImage.innerHTML = `
        <p><strong>Current photo:</strong></p>
        <img
          src="${escapeHTML(medication.medicationImage.url)}"
          alt="Current medication photo"
        >
      `;

    } else {

      currentMedicationImage.innerHTML =
        "<p>No current photo.</p>";

    }

    // Open the pop-up

    openEditModal();

  } catch (error) {

    console.error("Edit medication error:", error);
    alert(error.message);

  }

});

editMedicationForm.addEventListener("submit", async (event) => {

  event.preventDefault();

  editFormMessage.textContent = "";
  editFormMessage.className = "";

  const imageInput = document.getElementById("editMedicationImage");
  const image = imageInput.files[0];

  // Check image size

  if (image && image.size > 5 * 1024 * 1024) {

    editFormMessage.textContent =
      "Your image must be smaller than 5 MB.";

    editFormMessage.className = "error";

    return;
  }

  const medicationId =
    document.getElementById("editMedicationId").value;

  // Collect the updated information

  const formData = new FormData();

  formData.append(
    "medicationName",
    document.getElementById("editMedicationName").value.trim()
  );

  formData.append(
    "medicationType",
    document.getElementById("editMedicationType").value
  );

  formData.append(
    "quantity",
    document.getElementById("editQuantity").value
  );

  formData.append(
    "unit",
    document.getElementById("editUnit").value
  );

  formData.append(
    "expiryDate",
    document.getElementById("editExpiryDate").value
  );

  formData.append(
    "lowStockThreshold",
    document.getElementById("editLowStockThreshold").value
  );

  formData.append(
    "description",
    document.getElementById("editDescription").value
  );

  // Only send an image if the user selected a replacement

  if (image) {
    formData.append("medicationImage", image);
  }

  saveEditButton.disabled = true;
  saveEditButton.textContent = "Saving changes...";

  try {

const response = await apiFetch(
  `/api/medications/${encodeURIComponent(medicationId)}`,
      {
        method: "PUT",
        body: formData
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Unable to update medication."
      );
    }

    editFormMessage.textContent =
      "Medication updated successfully!";

    editFormMessage.className = "success";

    await loadInventory();

    closeEditModal();

  } catch (error) {

    console.error("Edit medication error:", error);

    editFormMessage.textContent = error.message;
    editFormMessage.className = "error";

  } finally {

    saveEditButton.disabled = false;
    saveEditButton.textContent = "Save changes";

  }

});


// ==========================================
// RECORD MEDICATION USAGE POP-UP
// ==========================================

// Open usage pop-up
function openUsageModal() {
  usageModal.classList.add("active");
  usageModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

// Close usage pop-up
function closeUsageModal() {
  usageModal.classList.remove("active");
  usageModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";

  usageForm.reset();
  usageFormMessage.textContent = "";
  usageFormMessage.className = "";
}

// Cancel button
cancelUsageButton.addEventListener("click", closeUsageModal);

// Click outside to close
usageModal.addEventListener("click", (event) => {
  if (event.target === usageModal) {
    closeUsageModal();
  }
});

// Escape key to close
document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    usageModal.classList.contains("active")
  ) {
    closeUsageModal();
  }
});


// ==========================================
// OPEN USAGE POP-UP
// ==========================================


// ==========================================
// OPEN USAGE POP-UP
// ==========================================

inventoryList.addEventListener("click", async (event) => {

  const usageButton = event.target.closest(".record-usage-button");

  if (!usageButton) return;

  const medicationId = usageButton.dataset.id;

  try {

    const response = await apiFetch("/api/medications");

    if (!response.ok) {
      throw new Error("Unable to retrieve medication.");
    }

    const medications = await response.json();

    const medication = medications.find(
      (item) => item._id === medicationId
    );

    if (!medication) {
      throw new Error("Medication not found.");
    }

    // Fill in medication information

    usageMedicationId.value = medication._id;

    usageMedicationName.textContent =
      medication.medicationName;

    usageAvailableQuantity.textContent =
      `${medication.quantity} ${medication.unit}`;

    // Prevent entering more than the available amount

    const amountInput = document.getElementById("amountUsed");

    amountInput.max = medication.quantity;

    configureQuantityInput(
      amountInput,
      medication.unit,
      true
    );

    openUsageModal();

  } catch (error) {

    console.error("Usage pop-up error:", error);
    alert(error.message);

  }

});

// ==========================================
// SAVE MEDICATION USAGE
// ==========================================

usageForm.addEventListener("submit", async (event) => {

  event.preventDefault();

  usageFormMessage.textContent = "";
  usageFormMessage.className = "";

  const medicationId = usageMedicationId.value;

  const amountUsed = Number(
    document.getElementById("amountUsed").value
  );

  if (!Number.isFinite(amountUsed) || amountUsed <= 0) {
    usageFormMessage.textContent =
      "Please enter an amount greater than zero.";

    usageFormMessage.className = "error";
    return;
  }

  saveUsageButton.disabled = true;
  saveUsageButton.textContent = "Saving...";

  try {

    const response = await apiFetch(
  `/api/medications/${encodeURIComponent(medicationId)}/usage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          amountUsed
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Unable to record medication usage."
      );
    }

    usageFormMessage.textContent =
      "Medication usage recorded successfully!";

    usageFormMessage.className = "success";

    // Refresh inventory
    await loadInventory();

    closeUsageModal();

  } catch (error) {

    console.error("Usage error:", error);

    usageFormMessage.textContent = error.message;
    usageFormMessage.className = "error";

  } finally {

    saveUsageButton.disabled = false;
    saveUsageButton.textContent = "Record usage";

  }

});
function configureQuantityInput(input, unit, isUsage = false) {
  if (!input) return;

  const decimalUnits = ["ml", "g", "other"];
  const allowsDecimals = decimalUnits.includes(
    String(unit || "").toLowerCase().trim()
  );

  input.step = allowsDecimals ? "0.01" : "1";

  input.min = isUsage
    ? (allowsDecimals ? "0.01" : "1")
    : "0";
}

// Delete medication
document.getElementById("inventoryList").addEventListener("click", async function (event) {
  const deleteButton = event.target.closest(".delete-medication-button");

  if (!deleteButton) return;

  const medicationId = deleteButton.dataset.id;

  const confirmed = confirm(
    "Are you sure you want to delete this medication? This action cannot be undone."
  );

  if (!confirmed) return;

  try {
    const response = await apiFetch(`/api/medications/${medicationId}`, {
      method: "DELETE"
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Could not delete medication.");
    }

    alert("Medication deleted successfully!");

    // Refresh the inventory
    loadInventory();

  } catch (error) {
    console.error("Error deleting medication:", error);
    alert(error.message);
  }
});
