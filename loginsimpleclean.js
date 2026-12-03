const express = require("express");
const crypt = require("crypto");
const mysql = require("mysql2");

const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

const pass = process.env.ROOTPASS;

const conn = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: pass,
    database: "paws",
    port: 3306
});

const hashRounds = 100;
const hashLength = 64;

conn.connect(function (err) {
    if (err) {
        console.log("Could not connect to MySQL:", err);
    } else {
        console.log("Database connection established");
    }
});

// Registration endpoint
app.post("/register", function (req, res) {
    const username = req.body.username;
    const email = req.body.email;
    const plainPass = req.body.password;

    if (!username || !email || !plainPass) {
        return res.status(400).send(
            "Please enter a username, email, and password."
        );
    }

    // Generate a salt and hash the password
    const salt = crypt.randomBytes(16).toString("hex");

    const hashedPass = crypt.pbkdf2Sync(
        plainPass,
        salt,
        hashRounds,
        hashLength,
        "sha512"
    ).toString("hex");

    // Insert the new user into MySQL
    const sql = `
        INSERT INTO users (username, email, password, salt)
        VALUES (?, ?, ?, ?)
    `;

    conn.query(
        sql,
        [username, email, hashedPass, salt],
        function (err, result) {
            if (err) {
                console.log("Registration error:", err);

                if (err.code === "ER_DUP_ENTRY") {
                    return res.status(409).send(
                        '<p>That username or email is already registered.</p>' +
                        '<a href="register.html">Return to registration</a>'
                    );
                }

                return res.status(500).send(
                    "Registration failed. Please try again."
                );
            }

            res.send(`
                <h2>You have successfully registered</h2>
                <p>Your account has been created.</p>
                <a href="login.html">Login here</a>
            `);
        }
    );
});

// Login endpoint
app.post("/login", function (req, res) {
    const username = req.body.username;
    const plainPass = req.body.password;

    if (!username || !plainPass) {
        return res.status(400).send(
            "Please enter your username and password."
        );
    }

    // Find the registered user
    const sql = "SELECT * FROM users WHERE username = ?";

    conn.query(sql, [username], function (err, result) {
        if (err) {
            console.log("Login error:", err);

            return res.status(500).send(
                "An error occurred while logging in."
            );
        }

        // Username was not found
        if (result.length === 0) {
            return res.status(401).send(`
                <h2>The login credentials were incorrect</h2>
                <a href="login.html">Try logging in again</a>
            `);
        }

        const user = result[0];

        // Hash the submitted password with the user's saved salt
        const hashedPass = crypt.pbkdf2Sync(
            plainPass,
            user.salt,
            hashRounds,
            hashLength,
            "sha512"
        ).toString("hex");

        // Compare the password hashes
        const submittedHash = Buffer.from(hashedPass, "hex");
        const storedHash = Buffer.from(user.password, "hex");

        if (
            submittedHash.length !== storedHash.length ||
            !crypt.timingSafeEqual(submittedHash, storedHash)
        ) {
            return res.status(401).send(`
                <h2>The login credentials were incorrect</h2>
                <a href="login.html">Try logging in again</a>
            `);
        }

        // Successful login
        res.send(`
            <h2>You have logged in successfully</h2>
            <p>Welcome, ${escapeHtml(user.username)}!</p>
            <a href="index.html">Return to Home</a>
        `);
    });
});

// Safely display the username in the response
function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
        const replacements = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return replacements[character];
    });
}

app.listen(3000, function () {
    console.log("Server running at http://localhost:3000");
});