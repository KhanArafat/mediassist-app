const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");

// File where users will be stored so they survive server restarts
const USERS_FILE = path.join(__dirname, "users.json");

// In-memory users & cases
let users = [];
const cases = [];

let nextUserId = 1;
let nextCaseId = 1;

/**
 * Load users from users.json (if it exists),
 * otherwise seed the default admin and create the file.
 */
function loadUsersFromFile() {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const raw = fs.readFileSync(USERS_FILE, "utf8");

      if (raw.trim().length > 0) {
        const parsed = JSON.parse(raw);

        if (Array.isArray(parsed)) {
          users = parsed;

          // Determine nextUserId based on max existing id
          const maxId = users.reduce(
            (max, u) =>
              typeof u.id === "number" && u.id > max ? u.id : max,
            0
          );
          nextUserId = maxId + 1;

          return;
        }
      }
    }
  } catch (err) {
    console.error("Error loading users.json, will re-seed admin:", err);
  }

  // Fallback: seed default admin user and save
  const adminPasswordHash = bcrypt.hashSync("admin123", 10);
  users = [
    {
      id: nextUserId++,
      name: "Admin User",
      email: "admin@mediassistant.com",
      passwordHash: adminPasswordHash,
      role: "admin"
    }
  ];

  saveUsersToFile();
}

/**
 * Save current users array into users.json
 */
function saveUsersToFile() {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), "utf8");
  } catch (err) {
    console.error("Error saving users.json:", err);
  }
}

// Helpers
function getNextUserId() {
  return nextUserId++;
}

function getNextCaseId() {
  return nextCaseId++;
}

// Initialize users on module load
loadUsersFromFile();

module.exports = {
  users,
  cases,
  getNextUserId,
  getNextCaseId,
  saveUsersToFile
};
