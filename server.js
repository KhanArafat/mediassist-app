const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const { JWT_SECRET, JWT_EXPIRES_IN } = require("./config");
const {
  users,
  cases,
  getNextUserId,
  getNextCaseId,
  saveUsersToFile
} = require("./data");
const { authRequired, requireRole } = require("./middleware/auth");

const app = express();
const PORT = 4000;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// Multer config for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + "-" + file.originalname);
  }
});
const upload = multer({ storage });

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend and uploads
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/**
 * Simple AI summarizer (placeholder for real AI)
 */
function aiSummarizeText(symptomsText) {
  if (!symptomsText) return "";
  const clean = symptomsText.trim().replace(/\s+/g, " ");
  const firstSentence = clean.split(/[\.\n]/)[0];
  return (
    "AI Summary:\n" +
    "- Main issue: " +
    firstSentence +
    ".\n- Details: " +
    clean
  );
}

/**
 * AUTH ROUTES
 */

// POST /api/auth/register
// body: { name, email, password, role }
app.post("/api/auth/register", (req, res) => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ message: "Missing fields" });
  }

  const allowedRoles = ["patient", "doctor", "admin"];
  if (!allowedRoles.includes(role)) {
    return res.status(400).json({ message: "Invalid role" });
  }

  const existing = users.find(
    (u) => u.email.toLowerCase() === email.toLowerCase()
  );
  if (existing) {
    return res.status(400).json({ message: "Email already registered" });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const newUser = {
    id: getNextUserId(),
    name,
    email,
    passwordHash,
    role
  };
  users.push(newUser);

  // 🔐 NEW: persist users to disk so accounts survive restarts
  saveUsersToFile();

  res.status(201).json({
    message: "User registered successfully",
    user: {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role
    }
  });
});

// POST /api/auth/login
// body: { email, password }
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: "Missing email or password" });
  }

  const user = users.find(
    (u) => u.email.toLowerCase() === email.toLowerCase()
  );
  if (!user) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const ok = bcrypt.compareSync(password, user.passwordHash);
  if (!ok) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const token = jwt.sign(
    {
      userId: user.id,
      role: user.role
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  });
});

/**
 * CASE ROUTES (protected by JWT and roles)
 */

// POST /api/cases  (patient only)
app.post(
  "/api/cases",
  authRequired,
  requireRole("patient"),
  upload.array("attachments", 5),
  (req, res) => {
    try {
      const { symptomsText } = req.body;
      if (!symptomsText) {
        return res
          .status(400)
          .json({ message: "symptomsText is required" });
      }

      const attachments = (req.files || []).map((file) => ({
        filename: file.filename,
        originalname: file.originalname,
        url: `/uploads/${file.filename}`
      }));

      const aiSummary = aiSummarizeText(symptomsText);

      const newCase = {
        id: getNextCaseId(),
        patientId: req.user.id,
        patientName: req.user.name,
        patientEmail: req.user.email,
        symptomsText,
        aiSummary,
        attachments,
        status: "OPEN", // OPEN, IN_REVIEW, COMPLETED
        doctorName: null,
        doctorNotes: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      cases.push(newCase);
      res.status(201).json(newCase);
    } catch (err) {
      console.error("Error creating case:", err);
      res.status(500).json({ message: "Server error" });
    }
  }
);

// GET /api/cases/patient  (patient only)
// returns cases for logged-in patient
app.get(
  "/api/cases/patient",
  authRequired,
  requireRole("patient"),
  (req, res) => {
    const myCases = cases.filter((c) => c.patientId === req.user.id);
    res.json(myCases);
  }
);

// GET /api/cases/doctor  (doctor only)
// returns all cases
app.get(
  "/api/cases/doctor",
  authRequired,
  requireRole("doctor"),
  (req, res) => {
    res.json(cases);
  }
);

// GET /api/cases/:id  (doctor only)
app.get(
  "/api/cases/:id",
  authRequired,
  requireRole("doctor"),
  (req, res) => {
    const id = parseInt(req.params.id, 10);
    const found = cases.find((c) => c.id === id);
    if (!found) {
      return res.status(404).json({ message: "Case not found" });
    }
    res.json(found);
  }
);

// PUT /api/cases/:id/doctor  (doctor only)
// body: { doctorName, doctorNotes, status }
app.put(
  "/api/cases/:id/doctor",
  authRequired,
  requireRole("doctor"),
  (req, res) => {
    const id = parseInt(req.params.id, 10);
    const { doctorName, doctorNotes, status } = req.body;

    const idx = cases.findIndex((c) => c.id === id);
    if (idx === -1) {
      return res.status(404).json({ message: "Case not found" });
    }

    const existing = cases[idx];
    const updated = {
      ...existing,
      doctorName: doctorName || existing.doctorName || req.user.name,
      doctorNotes: doctorNotes ?? existing.doctorNotes,
      status: status || existing.status,
      updatedAt: new Date().toISOString()
    };

    cases[idx] = updated;
    res.json(updated);
  }
);

/**
 * Admin stats  (admin only)
 */
app.get(
  "/api/admin/stats",
  authRequired,
  requireRole("admin"),
  (req, res) => {
    const total = cases.length;
    const open = cases.filter((c) => c.status === "OPEN").length;
    const inReview = cases.filter((c) => c.status === "IN_REVIEW").length;
    const completed = cases.filter((c) => c.status === "COMPLETED").length;

    res.json({
      totalCases: total,
      open,
      inReview,
      completed
    });
  }
);

app.listen(PORT, () => {
  console.log(`MediAssistant JWT server running on http://localhost:${PORT}`);
  console.log("Default admin:", "admin@mediassistant.com / admin123");
});
