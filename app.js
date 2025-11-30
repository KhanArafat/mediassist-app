const API_BASE = "http://localhost:4000";

// Elements
const authSection = document.getElementById("authSection");
const tabLogin = document.getElementById("tabLogin");
const tabRegister = document.getElementById("tabRegister");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");

const regName = document.getElementById("regName");
const regEmail = document.getElementById("regEmail");
const regPassword = document.getElementById("regPassword");
const regRole = document.getElementById("regRole");

const patientDashboard = document.getElementById("patientDashboard");
const doctorDashboard = document.getElementById("doctorDashboard");
const adminDashboard = document.getElementById("adminDashboard");

const userInfo = document.getElementById("userInfo");
const logoutBtn = document.getElementById("logoutBtn");

const patientCaseForm = document.getElementById("patientCaseForm");
const symptomsText = document.getElementById("symptomsText");
const attachmentsInput = document.getElementById("attachments");
const patientCasesDiv = document.getElementById("patientCases");

const doctorCasesListDiv = document.getElementById("doctorCasesList");
const doctorCaseDetailDiv = document.getElementById("doctorCaseDetail");

const adminStatsDiv = document.getElementById("adminStats");

// NEW: top-bar quick actions
const topActionsPatient = document.getElementById("topActionsPatient");
const topActionsDoctor = document.getElementById("topActionsDoctor");
const topActionsAdmin = document.getElementById("topActionsAdmin");

const btnPatientProfile = document.getElementById("btnPatientProfile");
const btnPatientAppointments = document.getElementById(
  "btnPatientAppointments"
);
const btnPatientPrescriptions = document.getElementById(
  "btnPatientPrescriptions"
);

const btnDoctorQueue = document.getElementById("btnDoctorQueue");
const btnDoctorFollowups = document.getElementById("btnDoctorFollowups");
const btnDoctorReports = document.getElementById("btnDoctorReports");

const btnAdminUsers = document.getElementById("btnAdminUsers");
const btnAdminLogs = document.getElementById("btnAdminLogs");

// Session: { token, user: { id, name, email, role } }
let session = null;

// ---- Session Helpers ----
function saveSession(sess) {
  session = sess;
  localStorage.setItem("mediassistantSession", JSON.stringify(sess));
}

function loadSession() {
  const raw = localStorage.getItem("mediassistantSession");
  if (!raw) return null;
  try {
    session = JSON.parse(raw);
    return session;
  } catch {
    session = null;
    return null;
  }
}

function clearSession() {
  session = null;
  localStorage.removeItem("mediassistantSession");
}

// Helper: fetch with Authorization header
async function authFetch(path, options = {}) {
  if (!session || !session.token) {
    throw new Error("Not authenticated");
  }

  const headers = options.headers || {};
  headers["Authorization"] = `Bearer ${session.token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  if (res.status === 401) {
    alert("Session expired / unauthorized. Please login again.");
    handleLogout();
    throw new Error("Unauthorized");
  }

  return res;
}

// ---- UI Helpers ----
function hideAllDashboardsAndActions() {
  authSection.classList.add("hidden");
  patientDashboard.classList.add("hidden");
  doctorDashboard.classList.add("hidden");
  adminDashboard.classList.add("hidden");

  if (topActionsPatient) topActionsPatient.classList.add("hidden");
  if (topActionsDoctor) topActionsDoctor.classList.add("hidden");
  if (topActionsAdmin) topActionsAdmin.classList.add("hidden");
}

function showAuth() {
  authSection.classList.remove("hidden");
  patientDashboard.classList.add("hidden");
  doctorDashboard.classList.add("hidden");
  adminDashboard.classList.add("hidden");

  if (topActionsPatient) topActionsPatient.classList.add("hidden");
  if (topActionsDoctor) topActionsDoctor.classList.add("hidden");
  if (topActionsAdmin) topActionsAdmin.classList.add("hidden");

  logoutBtn.classList.add("hidden");
  userInfo.textContent = "";
}

function showRoleDashboard(role) {
  hideAllDashboardsAndActions();

  logoutBtn.classList.remove("hidden");
  userInfo.textContent = `${session.user.name} (${session.user.role})`;

  if (role === "patient") {
    patientDashboard.classList.remove("hidden");
    if (topActionsPatient) topActionsPatient.classList.remove("hidden");
    refreshPatientCases();
  } else if (role === "doctor") {
    doctorDashboard.classList.remove("hidden");
    if (topActionsDoctor) topActionsDoctor.classList.remove("hidden");
    refreshDoctorCases();
  } else if (role === "admin") {
    adminDashboard.classList.remove("hidden");
    if (topActionsAdmin) topActionsAdmin.classList.remove("hidden");
    refreshAdminStats();
  }
}

function handleLogout() {
  clearSession();
  showAuth();
}

// ---- Tabs: Login / Register ----
tabLogin.addEventListener("click", () => {
  tabLogin.classList.add("active");
  tabRegister.classList.remove("active");
  loginForm.classList.remove("hidden");
  registerForm.classList.add("hidden");
});

tabRegister.addEventListener("click", () => {
  tabRegister.classList.add("active");
  tabLogin.classList.remove("active");
  registerForm.classList.remove("hidden");
  loginForm.classList.add("hidden");
});

// ---- Initial load ----
window.addEventListener("DOMContentLoaded", () => {
  const s = loadSession();
  if (s && s.user && s.token) {
    showRoleDashboard(s.user.role);
  } else {
    showAuth();
  }
});

// ---- Login ----
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = loginEmail.value.trim();
  const password = loginPassword.value;

  if (!email || !password) return;

  try {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();
    if (!res.ok) {
      alert("Login failed: " + (data.message || res.statusText));
      return;
    }

    saveSession({ token: data.token, user: data.user });
    loginPassword.value = "";
    showRoleDashboard(data.user.role);
  } catch (err) {
    console.error(err);
    alert("Error logging in.");
  }
});

// ---- Register ----
registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const name = regName.value.trim();
  const email = regEmail.value.trim();
  const password = regPassword.value;
  const role = regRole.value;

  if (!name || !email || !password || !role) return;

  try {
    const res = await fetch(`${API_BASE}/api/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name, email, password, role })
    });

    const data = await res.json();
    if (!res.ok) {
      alert("Registration failed: " + (data.message || res.statusText));
      return;
    }

    alert("Registered successfully! Logging you in...");
    // Auto-login after register
    const loginRes = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    const loginData = await loginRes.json();
    if (!loginRes.ok) {
      alert(
        "Login after register failed: " +
          (loginData.message || loginRes.statusText)
      );
      return;
    }

    saveSession({ token: loginData.token, user: loginData.user });
    regPassword.value = "";
    showRoleDashboard(loginData.user.role);
  } catch (err) {
    console.error(err);
    alert("Error registering.");
  }
});

// ---- Logout ----
logoutBtn.addEventListener("click", handleLogout);

// ---- Patient: Submit case ----
patientCaseForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!session || session.user.role !== "patient") return;

  const formData = new FormData();
  formData.append("symptomsText", symptomsText.value);

  const files = attachmentsInput.files;
  for (let i = 0; i < files.length; i++) {
    formData.append("attachments", files[i]);
  }

  try {
    const res = await authFetch("/api/cases", {
      method: "POST",
      body: formData
    });

    const data = await res.json();
    if (!res.ok) {
      alert("Failed to submit case: " + (data.message || res.statusText));
      return;
    }

    symptomsText.value = "";
    attachmentsInput.value = "";
    alert("Case submitted! AI and doctor will review it.");
    refreshPatientCases();
  } catch (err) {
    console.error(err);
    alert("Error submitting case.");
  }
});

// ---- Patient: View own cases ----
async function refreshPatientCases() {
  if (!session || session.user.role !== "patient") return;

  patientCasesDiv.innerHTML = '<p class="muted">Loading your cases...</p>';

  try {
    const res = await authFetch("/api/cases/patient");
    const data = await res.json();

    if (!Array.isArray(data) || data.length === 0) {
      patientCasesDiv.innerHTML =
        '<p class="muted">No cases yet. Submit your first symptoms above.</p>';
      return;
    }

    const cards = data
      .map((caseItem) => {
        const attachments = (caseItem.attachments || [])
          .map(
            (a) =>
              `<a href="${a.url}" target="_blank">${a.originalname}</a>`
          )
          .join(", ") || "None";

        const doctorInfo = caseItem.doctorNotes
          ? `<strong>Doctor:</strong> ${caseItem.doctorName || "N/A"}<br/>
             <strong>Doctor's Notes:</strong> ${caseItem.doctorNotes}`
          : "<em>Awaiting doctor's response...</em>";

        return `
          <div class="case-card">
            <div class="case-header">
              <span class="badge">${caseItem.status}</span>
              <span class="case-id">Case #${caseItem.id}</span>
            </div>
            <div class="case-body">
              <p><strong>Submitted:</strong> ${new Date(
                caseItem.createdAt
              ).toLocaleString()}</p>
              <p><strong>AI Processed Summary:</strong></p>
              <pre class="ai-summary">${caseItem.aiSummary}</pre>
              <p><strong>Attachments:</strong> ${attachments}</p>
              <div class="doctor-response">
                ${doctorInfo}
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    patientCasesDiv.innerHTML = cards;
  } catch (err) {
    console.error(err);
    patientCasesDiv.innerHTML =
      '<p class="error">Failed to load cases for patient.</p>';
  }
}

// ---- Doctor: View all cases ----
async function refreshDoctorCases() {
  if (!session || session.user.role !== "doctor") return;

  doctorCasesListDiv.innerHTML = '<p class="muted">Loading cases...</p>';
  doctorCaseDetailDiv.innerHTML =
    '<p class="muted">Select a case from the left to view & respond.</p>';

  try {
    const res = await authFetch("/api/cases/doctor");
    const data = await res.json();

    if (!Array.isArray(data) || data.length === 0) {
      doctorCasesListDiv.innerHTML =
        '<p class="muted">No cases yet.</p>';
      return;
    }

    const list = data
      .map(
        (caseItem) => `
        <div class="case-list-item" data-case-id="${caseItem.id}">
          <div>
            <strong>Case #${caseItem.id}</strong> - ${caseItem.patientName} (${caseItem.patientEmail})
          </div>
          <div class="muted small">
            Status: ${caseItem.status} • Submitted: ${new Date(
          caseItem.createdAt
        ).toLocaleString()}
          </div>
        </div>
      `
      )
      .join("");

    doctorCasesListDiv.innerHTML = list;

    document.querySelectorAll(".case-list-item").forEach((item) => {
      item.addEventListener("click", () => {
        const caseId = item.getAttribute("data-case-id");
        loadDoctorCaseDetail(caseId);
      });
    });
  } catch (err) {
    console.error(err);
    doctorCasesListDiv.innerHTML =
      '<p class="error">Failed to load cases.</p>';
  }
}

async function loadDoctorCaseDetail(caseId) {
  doctorCaseDetailDiv.innerHTML = '<p class="muted">Loading case...</p>';

  try {
    const res = await authFetch(`/api/cases/${caseId}`);
    if (!res.ok) {
      doctorCaseDetailDiv.innerHTML =
        '<p class="error">Case not found.</p>';
      return;
    }

    const caseItem = await res.json();

    const attachments = (caseItem.attachments || [])
      .map(
        (a) =>
          `<a href="${a.url}" target="_blank">${a.originalname}</a>`
      )
      .join(", ") || "None";

    const doctorNotesValue = caseItem.doctorNotes || "";
    const statusOptions = ["OPEN", "IN_REVIEW", "COMPLETED"]
      .map(
        (status) =>
          `<option value="${status}" ${
            caseItem.status === status ? "selected" : ""
          }>${status}</option>`
      )
      .join("");

    doctorCaseDetailDiv.innerHTML = `
      <div class="case-detail">
        <p><strong>Case #${caseItem.id}</strong></p>
        <p><strong>Patient:</strong> ${caseItem.patientName} (${caseItem.patientEmail})</p>
        <p><strong>Submitted:</strong> ${new Date(
          caseItem.createdAt
        ).toLocaleString()}</p>
        <hr/>
        <p><strong>Original Symptoms:</strong></p>
        <pre>${caseItem.symptomsText}</pre>
        <p><strong>AI Summary:</strong></p>
        <pre class="ai-summary">${caseItem.aiSummary}</pre>
        <p><strong>Attachments:</strong> ${attachments}</p>
        <hr/>
        <form id="doctorUpdateForm" class="form">
          <label>
            Your Name
            <input type="text" id="doctorNameInput" value="${
              session.user.name || ""
            }" required />
          </label>
          <label>
            Doctor Notes / Diagnosis
            <textarea id="doctorNotesInput" rows="4" required>${doctorNotesValue}</textarea>
          </label>
          <label>
            Status
            <select id="doctorStatusInput">
              ${statusOptions}
            </select>
          </label>
          <button type="submit" class="btn btn-primary full">
            <span class="button_top">Save & Send to Patient</span>
          </button>
        </form>
      </div>
    `;

    const doctorUpdateForm = document.getElementById("doctorUpdateForm");
    const doctorNameInput = document.getElementById("doctorNameInput");
    const doctorNotesInput = document.getElementById("doctorNotesInput");
    const doctorStatusInput = document.getElementById("doctorStatusInput");

    doctorUpdateForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      await updateDoctorCase(
        caseItem.id,
        doctorNameInput.value,
        doctorNotesInput.value,
        doctorStatusInput.value
      );
    });
  } catch (err) {
    console.error(err);
    doctorCaseDetailDiv.innerHTML =
      '<p class="error">Error loading case.</p>';
  }
}

async function updateDoctorCase(id, doctorName, doctorNotes, status) {
  try {
    const res = await authFetch(`/api/cases/${id}/doctor`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ doctorName, doctorNotes, status })
    });

    const data = await res.json();
    if (!res.ok) {
      alert("Failed to update case: " + (data.message || res.statusText));
      return;
    }

    alert("Case updated and visible to patient!");
    refreshDoctorCases();
    loadDoctorCaseDetail(id);
  } catch (err) {
    console.error(err);
    alert("Error updating case.");
  }
}

// ---- Admin: Stats ----
async function refreshAdminStats() {
  if (!session || session.user.role !== "admin") return;

  adminStatsDiv.innerHTML = '<p class="muted">Loading stats...</p>';

  try {
    const res = await authFetch("/api/admin/stats");
    const data = await res.json();

    // CHANGED: text line removed, only containers
    adminStatsDiv.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <span class="stat-label">Total Cases</span>
          <span class="stat-value">${data.totalCases}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Open</span>
          <span class="stat-value">${data.open}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">In Review</span>
          <span class="stat-value">${data.inReview}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Completed</span>
          <span class="stat-value">${data.completed}</span>
        </div>
      </div>
    `;
  } catch (err) {
    console.error(err);
    adminStatsDiv.innerHTML =
      '<p class="error">Failed to load stats.</p>';
  }
}

// ---- TOP ACTION BUTTONS BEHAVIOUR ----

// Patient quick actions
if (btnPatientProfile) {
  btnPatientProfile.addEventListener("click", () => {
    if (!session) return;
    alert(
      `Patient Profile\n\nName: ${session.user.name}\nEmail: ${session.user.email}\nRole: ${session.user.role}`
    );
  });
}

if (btnPatientAppointments) {
  btnPatientAppointments.addEventListener("click", () => {
    if (!session || session.user.role !== "patient") return;
    // Scroll to cases section as "appointments"
    patientCasesDiv.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

if (btnPatientPrescriptions) {
  btnPatientPrescriptions.addEventListener("click", () => {
    if (!session || session.user.role !== "patient") return;
    alert(
      "Prescriptions are visible inside each case once the doctor responds."
    );
    patientCasesDiv.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

// Doctor quick actions
if (btnDoctorQueue) {
  btnDoctorQueue.addEventListener("click", () => {
    if (!session || session.user.role !== "doctor") return;
    doctorDashboard.scrollIntoView({ behavior: "smooth", block: "start" });
    alert("Focus on cases with status OPEN – that’s your today’s queue.");
  });
}

if (btnDoctorFollowups) {
  btnDoctorFollowups.addEventListener("click", () => {
    if (!session || session.user.role !== "doctor") return;
    alert(
      "Follow-up logic can be added later (e.g., cases with COMPLETED status but recent activity)."
    );
    doctorDashboard.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

if (btnDoctorReports) {
  btnDoctorReports.addEventListener("click", () => {
    if (!session || session.user.role !== "doctor") return;
    alert("Report generation feature can be extended later for analytics.");
  });
}

// Admin quick actions
if (btnAdminUsers) {
  btnAdminUsers.addEventListener("click", () => {
    if (!session || session.user.role !== "admin") return;
    alert("User management (approve doctors, deactivate users) can be added here.");
  });
}

if (btnAdminLogs) {
  btnAdminLogs.addEventListener("click", () => {
    if (!session || session.user.role !== "admin") return;
    alert("System logs / audit trail feature placeholder.");
  });
}
