
// QUIZMASTER - SIGN UP

const signupForm = document.getElementById("signupForm");
const signupMessage = document.getElementById("signupMessage");

signupForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const fullName = document.getElementById("fullName").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    signupMessage.textContent = "Creating your account...";

    try {
        const response = await fetch("http://localhost:8080/api/auth/signup", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                fullName,
                email,
                password,
                confirmPassword
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Registration failed.");
        }

        localStorage.setItem("quizMasterToken", data.token);
        localStorage.setItem("quizMasterUser", JSON.stringify(data.user));

        signupMessage.textContent = "Account created successfully!";

        setTimeout(() => {
            window.location.href = "index.html";
        }, 1500);

    } catch (error) {
        signupMessage.textContent = error.message;
    }
});
