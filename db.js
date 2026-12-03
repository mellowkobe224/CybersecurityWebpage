
const mysql = require("mysql2");

// Connect to the existing MySQL database.
const conn = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "Ko$2284668246",
    database: "cybersecurity_website_db",
    port: 3306
});

// Check whether the database connection works.
conn.connect(function (err) {
    if (err) {
        console.error("MySQL connection failed:", err.message);
        return;
    }

    console.log("SUCCESS: Connected to MySQL!");
    console.log("Database: cybersecurity_website_db");

    // Read the users stored in the database.
    const sql = `
        SELECT user_id, full_name, username, email, created_at
        FROM users
        ORDER BY user_id
    `;

    conn.query(sql, function (err, results) {
        if (err) {
            console.error("Could not read the users table:", err.message);
        } else {
            console.log("SUCCESS: Users retrieved from MySQL!");
            console.log("Number of users:", results.length);
            console.table(results);
        }

        // Close the connection after the test.
        conn.end();
    });
});
