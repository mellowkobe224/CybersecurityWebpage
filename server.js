require("dotenv").config();

const express = require("express");
const session = require("express-session");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;

// --------------------------------------------------
// PROJECT FILE LOCATIONS
// --------------------------------------------------

const WEBSITE_DIR = __dirname;
const IMAGE_DIR = path.join(WEBSITE_DIR, "images");

// --------------------------------------------------
// MIDDLEWARE
// --------------------------------------------------

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --------------------------------------------------
// DATABASE CONNECTION
// --------------------------------------------------

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// --------------------------------------------------
// SESSION CONFIGURATION
// --------------------------------------------------

app.use(session({
    name: "blueshield.sid",
    secret: process.env.SESSION_SECRET || "change-this-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false
    }
}));

// --------------------------------------------------
// AUTHENTICATION MIDDLEWARE
// --------------------------------------------------

function requireLogin(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: "Please log in to access this resource."
        });
    }

    next();
}

function requirePageLogin(req, res, next) {
    if (!req.session.user) {
        return res.redirect("/login.html");
    }

    next();
}

// --------------------------------------------------
// PROTECT SERVER FILES
// --------------------------------------------------

app.use((req, res, next) => {
    const blockedFiles = [
        "server.js",
        "package.json",
        "package-lock.json",
        "schema.sql",
        ".env"
    ];

    const requestedFile = path.basename(req.path);

    if (
        blockedFiles.includes(requestedFile) ||
        req.path.startsWith("/node_modules/") ||
        req.path.startsWith("/.git/")
    ) {
        return res.sendStatus(404);
    }

    next();
});

// --------------------------------------------------
// PROTECTED PAGES
// Keep these BEFORE static file serving.
// --------------------------------------------------

app.get("/dashboard", requirePageLogin, (req, res) => {
    res.sendFile(path.join(WEBSITE_DIR, "dashboard.html"));
});

app.get("/profile", requirePageLogin, (req, res) => {
    res.sendFile(path.join(WEBSITE_DIR, "profile.html"));
});

// Prevent direct access to the protected HTML files.
app.get("/dashboard.html", (req, res) => {
    if (!req.session.user) {
        return res.redirect("/login.html");
    }

    res.sendFile(path.join(WEBSITE_DIR, "dashboard.html"));
});

app.get("/profile.html", (req, res) => {
    if (!req.session.user) {
        return res.redirect("/login.html");
    }

    res.sendFile(path.join(WEBSITE_DIR, "profile.html"));
});

// --------------------------------------------------
// PUBLIC HTML PAGES
// Files are located beside server.js.
// --------------------------------------------------

const publicPages = [
    "index.html",
    "about.html",
    "careers.html",
    "skills.html",
    "login.html",
    "register.html"
];

publicPages.forEach(page => {
    app.get(`/${page}`, (req, res) => {
        res.sendFile(path.join(WEBSITE_DIR, page));
    });
});

// Main homepage
app.get("/", (req, res) => {
    res.sendFile(path.join(WEBSITE_DIR, "index.html"));
});

// --------------------------------------------------
// CSS AND JAVASCRIPT FILES
// --------------------------------------------------

const frontendFiles = [
    "style.css",
    "app.js",
    "auth.js",
    "dashboard.js"
];

frontendFiles.forEach(file => {
    app.get(`/${file}`, (req, res) => {
        const filePath = path.join(WEBSITE_DIR, file);

        if (!fs.existsSync(filePath)) {
            return res.status(404).send(`${file} was not found.`);
        }

        res.sendFile(filePath);
    });
});

// --------------------------------------------------
// IMAGE FILES
// Images are located inside the images folder.
// --------------------------------------------------

app.use("/images", express.static(IMAGE_DIR));

// --------------------------------------------------
// CHECK LOGIN STATUS
// --------------------------------------------------

app.get("/api/auth/me", (req, res) => {
    if (!req.session.user) {
        return res.json({
            loggedIn: false,
            user: null
        });
    }

    res.json({
        loggedIn: true,
        user: req.session.user
    });
});

// --------------------------------------------------
// REGISTER ACCOUNT
// --------------------------------------------------

app.post("/api/auth/register", async (req, res) => {
    try {
        const { full_name, username, email, password } = req.body;

        if (!full_name || !username || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please complete every field."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters."
            });
        }

        const [existing] = await pool.execute(
            `SELECT user_id FROM users
             WHERE username = ? OR email = ?`,
            [username, email]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "That username or email is already registered."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const [result] = await pool.execute(
            `INSERT INTO users
             (full_name, username, email, password_hash)
             VALUES (?, ?, ?, ?)`,
            [full_name, username, email, passwordHash]
        );

        req.session.regenerate(error => {
            if (error) {
                console.error("Session error:", error);

                return res.status(500).json({
                    success: false,
                    message: "Account created, but login could not be started."
                });
            }

            req.session.user = {
                user_id: result.insertId,
                full_name,
                username,
                email
            };

            req.session.save(error => {
                if (error) {
                    console.error("Session save error:", error);

                    return res.status(500).json({
                        success: false,
                        message: "Account created, but session could not be saved."
                    });
                }

                res.status(201).json({
                    success: true,
                    message: "Account created successfully."
                });
            });
        });

    } catch (error) {
        console.error("Registration error:", error);

        res.status(500).json({
            success: false,
            message: "Could not register your account."
        });
    }
});

// --------------------------------------------------
// LOGIN
// --------------------------------------------------

app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Enter your email and password."
            });
        }

        const [users] = await pool.execute(
            `SELECT user_id, full_name, username, email, password_hash
             FROM users
             WHERE email = ?`,
            [email]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Incorrect email or password."
            });
        }

        const user = users[0];

        const passwordMatches = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: "Incorrect email or password."
            });
        }

        req.session.regenerate(error => {
            if (error) {
                console.error("Session error:", error);

                return res.status(500).json({
                    success: false,
                    message: "Could not start your session."
                });
            }

            req.session.user = {
                user_id: user.user_id,
                full_name: user.full_name,
                username: user.username,
                email: user.email
            };

            req.session.save(error => {
                if (error) {
                    console.error("Session save error:", error);

                    return res.status(500).json({
                        success: false,
                        message: "Could not save your session."
                    });
                }

                res.json({
                    success: true,
                    message: "Login successful."
                });
            });
        });

    } catch (error) {
        console.error("Login error:", error);

        res.status(500).json({
            success: false,
            message: "Could not log in."
        });
    }
});

// --------------------------------------------------
// LOGOUT
// --------------------------------------------------

app.post("/api/auth/logout", (req, res) => {
    req.session.destroy(error => {
        if (error) {
            console.error("Logout error:", error);

            return res.status(500).json({
                success: false,
                message: "Could not log out."
            });
        }

        res.clearCookie("blueshield.sid");

        res.json({
            success: true,
            message: "You have logged out."
        });
    });
});

// --------------------------------------------------
// READ RESOURCES
// --------------------------------------------------

app.get("/api/resources", requireLogin, async (req, res) => {
    try {
        const [records] = await pool.execute(
            `SELECT resource_id, title, category, description,
                    created_at, updated_at
             FROM cyber_resources
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [req.session.user.user_id]
        );

        res.json({ records });

    } catch (error) {
        console.error("Read error:", error);

        res.status(500).json({
            message: "Could not load resources."
        });
    }
});

// --------------------------------------------------
// CREATE RESOURCE
// --------------------------------------------------

app.post("/api/resources", requireLogin, async (req, res) => {
    try {
        const { title, category, description } = req.body;

        if (!title || !category || !description) {
            return res.status(400).json({
                message: "Complete all resource fields."
            });
        }

        const [result] = await pool.execute(
            `INSERT INTO cyber_resources
             (user_id, title, category, description)
             VALUES (?, ?, ?, ?)`,
            [
                req.session.user.user_id,
                title,
                category,
                description
            ]
        );

        res.status(201).json({
            success: true,
            message: "Resource created.",
            resource_id: result.insertId
        });

    } catch (error) {
        console.error("Create error:", error);

        res.status(500).json({
            message: "Could not create resource."
        });
    }
});

// --------------------------------------------------
// UPDATE RESOURCE
// --------------------------------------------------

app.put("/api/resources/:id", requireLogin, async (req, res) => {
    try {
        const { title, category, description } = req.body;
        const resourceId = Number(req.params.id);

        if (!Number.isInteger(resourceId) || resourceId < 1) {
            return res.status(400).json({
                message: "Invalid resource ID."
            });
        }

        if (!title || !category || !description) {
            return res.status(400).json({
                message: "Complete all resource fields."
            });
        }

        const [result] = await pool.execute(
            `UPDATE cyber_resources
             SET title = ?, category = ?, description = ?
             WHERE resource_id = ? AND user_id = ?`,
            [
                title,
                category,
                description,
                resourceId,
                req.session.user.user_id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Resource not found."
            });
        }

        res.json({
            success: true,
            message: "Resource updated."
        });

    } catch (error) {
        console.error("Update error:", error);

        res.status(500).json({
            message: "Could not update resource."
        });
    }
});

// --------------------------------------------------
// DELETE RESOURCE
// --------------------------------------------------

app.delete("/api/resources/:id", requireLogin, async (req, res) => {
    try {
        const resourceId = Number(req.params.id);

        if (!Number.isInteger(resourceId) || resourceId < 1) {
            return res.status(400).json({
                message: "Invalid resource ID."
            });
        }

        const [result] = await pool.execute(
            `DELETE FROM cyber_resources
             WHERE resource_id = ? AND user_id = ?`,
            [
                resourceId,
                req.session.user.user_id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Resource not found."
            });
        }

        res.json({
            success: true,
            message: "Resource deleted."
        });

    } catch (error) {
        console.error("Delete error:", error);

        res.status(500).json({
            message: "Could not delete resource."
        });
    }
});

// --------------------------------------------------
// CUSTOM 404 PAGE
// --------------------------------------------------

app.use((req, res) => {
    const notFoundPage = path.join(WEBSITE_DIR, "404.html");

    if (fs.existsSync(notFoundPage)) {
        return res.status(404).sendFile(notFoundPage);
    }

    res.status(404).send("Page not found.");
});

// --------------------------------------------------
// START SERVER
// --------------------------------------------------

async function startServer() {
    try {
        await pool.query("SELECT 1");

        console.log("MySQL connection successful.");

        app.listen(PORT, () => {
            console.log("------------------------------------");
            console.log("BlueShield Cyber is running.");
            console.log(`Website: http://localhost:${PORT}`);
            console.log("------------------------------------");
        });

    } catch (error) {
        console.error("Database connection failed:", error);
        process.exit(1);
    }
}

startServer();
