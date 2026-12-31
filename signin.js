
// QUIZMASTER - SIGN IN

const signinForm = document.getElementById("signinForm");
const signinMessage = document.getElementById("signinMessage");

signinForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    signinMessage.textContent = "Signing in...";

    try {
        const response = await fetch("http://localhost:8080/api/auth/signin", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Login failed.");
        }

        localStorage.setItem("quizMasterToken", data.token);
        localStorage.setItem("quizMasterUser", JSON.stringify(data.user));

        signinMessage.textContent = "Login successful!";

        setTimeout(() => {
            window.location.href = "index.html";
        }, 1500);

    } catch (error) {
        signinMessage.textContent = error.message;
    }
});
