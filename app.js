// ===================================
// 1. ADD A MEDICATION
// ===================================

const medicationForm = document.querySelector("#medicationForm");

medicationForm.addEventListener("submit", async (event) => {

  event.preventDefault();

  const medicationData = {

    medicationName: document.querySelector("#medicationName").value,

    medicationType: document.querySelector("#medicationType").value,

    medicationImage: document.querySelector("#medicationImage").value,

    conditionTreated: document.querySelector("#conditionTreated").value,

    prescribedDose: {
      quantity: Number(document.querySelector("#prescribedDose").value),
      unit: document.querySelector("#doseUnit").value
    },

    containerQuantity: {
      quantity: Number(document.querySelector("#containerQuantity").value),
      unit: document.querySelector("#doseUnit").value
    },

    prescriptionLength: {
      value: Number(document.querySelector("#prescriptionLength").value),
      unit: document.querySelector("#lengthUnit").value
    },

    instructions: {
      additionalNotes: document.querySelector("#instructions").value
    }

  };

  try {

    const response = await fetch("/api/medications", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(medicationData)
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message);
    }

    document.querySelector("#formMessage").textContent =
      "Medication added successfully!";

    medicationForm.reset();

    loadDashboard();

  } catch (error) {

    document.querySelector("#formMessage").textContent =
      error.message;

  }

});


// ===================================
// 2. DISPLAY THE DASHBOARD
// ===================================

async function loadDashboard() {

  try {

    const response = await fetch("/api/dashboard");

    if (!response.ok) {
      throw new Error("Could not load medications.");
    }

    const medications = await response.json();

    const dashboard = document.querySelector("#medicationDashboard");

    dashboard.innerHTML = "";

    if (medications.length === 0) {
      dashboard.textContent = "You haven't added any medications yet.";
      return;
    }

    medications.forEach((prescription) => {

      const medication = prescription.medicationId;

      const card = document.createElement("div");
      card.classList.add("medication-card");

      const name = document.createElement("h3");
      name.textContent = medication.medicationName;

      const type = document.createElement("p");
      type.textContent = "Type: " + medication.medicationType;

      const condition = document.createElement("p");
      condition.textContent =
        "Condition: " + prescription.conditionTreated;

      const supply = document.createElement("p");
      supply.textContent =
        "Remaining: " +
        prescription.remainingQuantity.quantity +
        " " +
        prescription.remainingQuantity.unit;

      const dose = document.createElement("p");
      dose.textContent =
        "Prescribed dose: " +
        prescription.prescribedDose.quantity +
        " " +
        prescription.prescribedDose.unit;

      const instructions = document.createElement("p");
      instructions.textContent =
        "Instructions: " +
        (prescription.instructions?.additionalNotes || "None provided");

      // Medication image
      if (medication.medicationImage) {

        const image = document.createElement("img");

        image.src = medication.medicationImage;
        image.alt = medication.medicationName;
        image.width = 100;

        card.appendChild(image);

      }

      // Add information to card
      card.append(
        name,
        type,
        condition,
        dose,
        supply,
        instructions
      );

      // Record intake button
      const intakeButton = document.createElement("button");

      intakeButton.textContent = "Record Intake";

      intakeButton.addEventListener("click", () => {
        recordIntake(prescription._id);
      });

      card.appendChild(intakeButton);

      dashboard.appendChild(card);

    });

  } catch (error) {

    console.error("Dashboard error:", error);

  }

}


// ===================================
// 3. RECORD MEDICATION INTAKE
// ===================================

async function recordIntake(prescriptionId) {

  const quantity = Number(
    prompt("Enter the quantity you took:")
  );

  if (!Number.isFinite(quantity) || quantity <= 0) {
    alert("Please enter a valid quantity.");
    return;
  }

  try {

    // Find the selected prescription's unit
    const dashboardResponse = await fetch("/api/dashboard");
    const prescriptions = await dashboardResponse.json();

    const selectedPrescription = prescriptions.find(
      (item) => item._id === prescriptionId
    );

    if (!selectedPrescription) {
      throw new Error("Prescription not found.");
    }

    const unit = selectedPrescription.remainingQuantity.unit;

    const response = await fetch("/api/intakes", {

      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        prescriptionId,
        quantity,
        unit
      })

    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message);
    }

    alert("Medication intake recorded!");

    // Refresh dashboard
    loadDashboard();

  } catch (error) {

    alert(error.message);

  }

}


// ===================================
// 4. LOAD DASHBOARD WHEN PAGE OPENS
// ===================================

loadDashboard();
