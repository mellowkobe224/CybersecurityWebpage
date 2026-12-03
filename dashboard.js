
document.addEventListener("DOMContentLoaded", () => {
    const resourceForm = document.getElementById("resource-form");
    const resourceList = document.getElementById("resource-list");
    const resourceMessage = document.getElementById("resource-message");

    const titleInput = document.getElementById("form-title");
    const categoryInput = document.getElementById("form-category");
    const descriptionInput = document.getElementById("form-description");

    const saveButton = document.getElementById("save-resource");
    const cancelButton = document.getElementById("cancel-edit");
    const formHeading = document.getElementById("form-heading");
    const refreshButton = document.getElementById("refresh-resources");

    let editingId = null;

    // ----------------------------------------
    // LOAD RESOURCES
    // ----------------------------------------

    async function loadResources() {
        resourceList.textContent = "Loading your resources...";

        try {
            const response = await fetch("/api/resources");

            if (response.status === 401) {
                window.location.href = "/login.html";
                return;
            }

            const data = await response.json();

            if (!response.ok) {
                resourceList.textContent =
                    data.message || "Unable to load resources.";
                return;
            }

            displayResources(data.records || []);

        } catch (error) {
            console.error("Loading resources error:", error);
            resourceList.textContent =
                "Could not connect to the server.";
        }
    }

    // ----------------------------------------
    // DISPLAY RESOURCES
    // ----------------------------------------

    function displayResources(records) {
        resourceList.replaceChildren();

        if (records.length === 0) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "muted";
            emptyMessage.textContent =
                "You have not created any resources yet. Use the form to add your first one.";

            resourceList.appendChild(emptyMessage);
            return;
        }

        records.forEach(resource => {
            const card = document.createElement("article");
            card.className = "resource-card";

            const title = document.createElement("h3");
            title.textContent = resource.title;

            const category = document.createElement("p");
            category.className = "text-sm font-bold";
            category.textContent = `Category: ${resource.category}`;

            const description = document.createElement("p");
            description.textContent = resource.description;

            const actions = document.createElement("div");
            actions.className = "resource-actions";

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.textContent = "Edit";

            editButton.addEventListener("click", () => {
                beginEdit(resource);
            });

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "delete-button";
            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", () => {
                deleteResource(resource.resource_id);
            });

            actions.append(editButton, deleteButton);
            card.append(title, category, description, actions);

            resourceList.appendChild(card);
        });
    }

    // ----------------------------------------
    // CREATE OR UPDATE RESOURCE
    // ----------------------------------------

    resourceForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const resource = {
            title: titleInput.value.trim(),
            category: categoryInput.value,
            description: descriptionInput.value.trim()
        };

        if (!resource.title || !resource.category || !resource.description) {
            resourceMessage.textContent = "Please complete every field.";
            return;
        }

        const isEditing = editingId !== null;

        const url = isEditing
            ? `/api/resources/${editingId}`
            : "/api/resources";

        const method = isEditing ? "PUT" : "POST";

        saveButton.disabled = true;
        saveButton.textContent = isEditing ? "Updating..." : "Saving...";

        try {
            const response = await fetch(url, {
                method,
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(resource)
            });

            const data = await response.json();

            if (response.status === 401) {
                window.location.href = "/login.html";
                return;
            }

            if (!response.ok) {
                resourceMessage.textContent =
                    data.message || "Unable to save resource.";
                return;
            }

            resourceMessage.style.color = "#16794b";
            resourceMessage.textContent = isEditing
                ? "Resource updated successfully."
                : "Resource created successfully.";

            resetForm();
            await loadResources();

        } catch (error) {
            console.error("Saving resource error:", error);
            resourceMessage.textContent =
                "Could not connect to the server.";
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = "Save Resource";
        }
    });

    // ----------------------------------------
    // EDIT RESOURCE
    // ----------------------------------------

    function beginEdit(resource) {
        editingId = resource.resource_id;

        titleInput.value = resource.title;
        categoryInput.value = resource.category;
        descriptionInput.value = resource.description;

        formHeading.textContent = "Update Resource";
        saveButton.textContent = "Update Resource";
        cancelButton.style.display = "inline-flex";

        resourceMessage.textContent =
            "Edit the information and select Update Resource.";

        resourceForm.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    // ----------------------------------------
    // DELETE RESOURCE
    // ----------------------------------------

    async function deleteResource(resourceId) {
        const confirmed = window.confirm(
            "Are you sure you want to delete this resource?"
        );

        if (!confirmed) {
            return;
        }

        try {
            const response = await fetch(`/api/resources/${resourceId}`, {
                method: "DELETE"
            });

            const data = await response.json();

            if (response.status === 401) {
                window.location.href = "/login.html";
                return;
            }

            if (!response.ok) {
                resourceMessage.textContent =
                    data.message || "Unable to delete resource.";
                return;
            }

            resourceMessage.style.color = "#16794b";
            resourceMessage.textContent = "Resource deleted successfully.";

            if (editingId === resourceId) {
                resetForm();
            }

            await loadResources();

        } catch (error) {
            console.error("Deleting resource error:", error);
            resourceMessage.textContent =
                "Could not connect to the server.";
        }
    }

    // ----------------------------------------
    // RESET FORM
    // ----------------------------------------

    function resetForm() {
        resourceForm.reset();
        editingId = null;

        formHeading.textContent = "Create a Resource";
        saveButton.textContent = "Save Resource";
        cancelButton.style.display = "none";
    }

    cancelButton.addEventListener("click", () => {
        resetForm();
        resourceMessage.textContent = "";
    });

    // ----------------------------------------
    // REFRESH RESOURCES
    // ----------------------------------------

    if (refreshButton) {
        refreshButton.addEventListener("click", loadResources);
    }

    loadResources();
});
