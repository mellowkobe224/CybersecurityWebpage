
document.addEventListener("DOMContentLoaded", async () => {
    const authLinks = document.querySelectorAll("[data-auth-link]");
    const memberLinks = document.querySelectorAll("[data-member-link]");
    const userSlots = document.querySelectorAll("[data-user-slot]");
    const logoutButtons = document.querySelectorAll("[data-logout]");

    function showLoggedOutNavigation() {
        authLinks.forEach(link => link.style.display = "");
        memberLinks.forEach(link => link.style.display = "none");
        userSlots.forEach(slot => slot.textContent = "");
        logoutButtons.forEach(button => button.style.display = "none");
    }

    function showLoggedInNavigation(user) {
        authLinks.forEach(link => link.style.display = "none");
        memberLinks.forEach(link => link.style.display = "");
        userSlots.forEach(slot => {
            slot.textContent = `Welcome, ${user.username || user.full_name}`;
        });
        logoutButtons.forEach(button => button.style.display = "");
    }

    try {
        const response = await fetch("/api/auth/me");
        const data = await response.json();

        if (data.loggedIn && data.user) {
            showLoggedInNavigation(data.user);
        } else {
            showLoggedOutNavigation();
        }
    } catch (error) {
        console.error("Could not check login status:", error);
        showLoggedOutNavigation();
    }

    logoutButtons.forEach(button => {
        button.addEventListener("click", async () => {
            try {
                const response = await fetch("/api/auth/logout", {
                    method: "POST"
                });

                const data = await response.json();

                if (response.ok && data.success) {
                    window.location.href = "/index.html";
                } else {
                    alert(data.message || "Unable to log out.");
                }
            } catch (error) {
                console.error("Logout error:", error);
                alert("There was a problem logging out.");
            }
        });
    });
});
