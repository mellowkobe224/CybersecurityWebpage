
document.addEventListener("DOMContentLoaded", () => {

    // ----------------------------------------
    // REGISTRATION
    // ----------------------------------------

    const registerForm = document.getElementById("register-form");

    if (registerForm) {
        registerForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const message = document.getElementById("register-message");
            const formData = new FormData(registerForm);

            const account = {
                full_name: formData.get("full_name").trim(),
                username: formData.get("username").trim(),
                email: formData.get("email").trim(),
                password: formData.get("password")
            };

            message.textContent = "Creating your account...";

            try {
                const response = await fetch("/api/auth/register", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(account)
                });

                const data = await response.json();

                if (!response.ok) {
                    message.textContent = data.message || "Registration failed.";
                    return;
                }

                message.style.color = "#16794b";
                message.textContent = "Account created successfully!";

                window.location.href = "/dashboard";

            } catch (error) {
                console.error("Registration error:", error);
                message.textContent = "Could not connect to the server.";
            }
        });
    }

    // ----------------------------------------
    // LOGIN
    // ----------------------------------------

    const loginForm = document.getElementById("login-form");

    if (loginForm) {
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const message = document.getElementById("login-message");
            const formData = new FormData(loginForm);

            const credentials = {
                email: formData.get("email").trim(),
                password: formData.get("password")
            };

            message.textContent = "Signing you in...";

            try {
                const response = await fetch("/api/auth/login", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(credentials)
                });

                const data = await response.json();

                if (!response.ok) {
                    message.textContent = data.message || "Login failed.";
                    return;
                }

                message.style.color = "#16794b";
                message.textContent = "Login successful!";

                window.location.href = "/dashboard";

            } catch (error) {
                console.error("Login error:", error);
                message.textContent = "Could not connect to the server.";
            }
        });
    }
});
