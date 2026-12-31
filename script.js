
/* ==========================
   QUIZMASTER - JAVASCRIPT
========================== */

// APPLICATION DATA

// CONNECT TO QUIZMASTER BACKEND
const socket = io("http://localhost:8080");

let quizzes = JSON.parse(localStorage.getItem("quizMasterQuizzes")) || [];
let currentQuiz = null;
let currentPin = null;
let players = [];
let currentPlayer = "";
let isHost = false;
let currentQuestionIndex = 0;
let playerScore = 0;
let timerInterval = null;
let timeRemaining = 20;
let gameCount = Number(localStorage.getItem("quizMasterGames")) || 0;


// PAGE NAVIGATION

function showPage(pageId) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    document.getElementById(pageId).classList.add("active");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}



// ADMIN LOGIN - CONNECT TO BACKEND

document.getElementById("loginForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = document.getElementById("adminUsername").value.trim();
    const password = document.getElementById("adminPassword").value;

    const message = document.getElementById("adminLoginMessage");

    message.textContent = "Logging in...";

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

        // SAVE LOGIN INFORMATION
        localStorage.setItem("quizMasterToken", data.token);
        localStorage.setItem("quizMasterUser", JSON.stringify(data.user));

        message.textContent = "Login successful!";

        // OPEN ADMIN DASHBOARD
        showPage("dashboard");
        updateDashboard();

    } catch (error) {
        message.textContent = error.message;
        console.error("Admin login error:", error);
    }
});



function logout() {
    showPage("home");
}


// SAVE QUIZZES

function saveQuizzes() {
    localStorage.setItem("quizMasterQuizzes", JSON.stringify(quizzes));
}


// DASHBOARD


async function updateDashboard() {
    const token = localStorage.getItem("quizMasterToken");

    // FETCH QUIZZES FROM THE BACKEND
    try {
        const response = await fetch("http://localhost:8080/api/quizzes", {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error("Could not load your quizzes.");
        }

        const data = await response.json();

        // Update the quizzes array with database results
        quizzes = data.quizzes.map(quiz => ({
            ...quiz,
            id: quiz._id
        }));

    } catch (error) {
        console.error("Dashboard error:", error);
        alert("Could not load quizzes. Please sign in again.");
        return;
    }

    // UPDATE DASHBOARD STATISTICS
    document.getElementById("quizCount").textContent = quizzes.length;

    const totalQuestions = quizzes.reduce((total, quiz) => {
        return total + quiz.questions.length;
    }, 0);

    document.getElementById("questionCount").textContent = totalQuestions;
    document.getElementById("gameCount").textContent = gameCount;

    // DISPLAY QUIZZES
    const quizList = document.getElementById("quizList");
    quizList.innerHTML = "";

    if (quizzes.length === 0) {
        quizList.innerHTML = `
            <div class="empty-state">
                <h3>No quizzes yet!</h3>
                <p>Create your first quiz to get started.</p>
            </div>
        `;
        return;
    }

    quizzes.forEach(quiz => {
        const card = document.createElement("div");
        card.className = "quiz-card";

        const title = document.createElement("h3");
        title.textContent = quiz.title;

        const description = document.createElement("p");
        description.textContent =
            `${quiz.questions.length} questions • ${quiz.time}s per question`;

        const hostButton = document.createElement("button");
        hostButton.className = "primary-btn";
        hostButton.textContent = "Host Game";
        hostButton.addEventListener("click", () => hostQuiz(quiz.id));

        const deleteButton = document.createElement("button");
        deleteButton.className = "delete-btn";
        deleteButton.textContent = "Delete Quiz";
        deleteButton.addEventListener("click", () => deleteQuiz(quiz.id));

        card.append(title, description, hostButton, deleteButton);
        quizList.appendChild(card);
    });
}



// CREATE QUESTIONS

let questionCounter = 0;

function addQuestion() {
    questionCounter++;

    const container = document.getElementById("questionContainer");

    const card = document.createElement("div");
    card.className = "question-card";

    card.innerHTML = `
        <div class="question-card-header">
            <h3>Question ${questionCounter}</h3>
            <button type="button" class="remove-question">
                Remove
            </button>
        </div>

        <label>Question</label>
        <input type="text" class="question-text"
            placeholder="Enter your question" required>

        <label>Answer options</label>

        <input type="text" class="option-input"
            placeholder="Option A" required>

        <input type="text" class="option-input"
            placeholder="Option B" required>

        <input type="text" class="option-input"
            placeholder="Option C" required>

        <input type="text" class="option-input"
            placeholder="Option D" required>

        <label>Correct Answer</label>
        <select class="correct-option">
            <option value="0">Option A</option>
            <option value="1">Option B</option>
            <option value="2">Option C</option>
            <option value="3">Option D</option>
        </select>
    `;

    card.querySelector(".remove-question").addEventListener("click", () => {
        card.remove();
        updateQuestionNumber();
    });

    container.appendChild(card);
    updateQuestionNumber();
}


function updateQuestionNumber() {
    const total = document.querySelectorAll(".question-card").length;
    document.getElementById("questionNumber").textContent =
        `${total} Questions`;
}



// SAVE NEW QUIZ TO MONGODB

document.getElementById("quizForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const title = document.getElementById("quizTitle").value.trim();
    const description = document.getElementById("quizDescription").value.trim();
    const time = Number(document.getElementById("questionTime").value);

    const questionCards = document.querySelectorAll(".question-card");

    if (!title) {
        alert("Please enter a quiz title.");
        return;
    }

    if (questionCards.length === 0) {
        alert("Please add at least one question.");
        return;
    }

    const questions = [];

    for (const card of questionCards) {
        const question = card.querySelector(".question-text").value.trim();

        const options = Array.from(
            card.querySelectorAll(".option-input")
        ).map(input => input.value.trim());

        const correctAnswer = Number(
            card.querySelector(".correct-option").value
        );

        if (!question || options.some(option => !option)) {
            alert("Please complete every question and all four options.");
            return;
        }

        questions.push({
            question,
            options,
            correctAnswer
        });
    }

    const newQuiz = {
        title,
        description,
        time,
        questions
    };

    const token = localStorage.getItem("quizMasterToken");

    if (!token) {
        alert("Please sign in before saving a quiz.");
        return;
    }

    try {
        const response = await fetch("http://localhost:8080/api/quizzes", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(newQuiz)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Could not save quiz.");
        }

        document.getElementById("quizForm").reset();
        document.getElementById("questionContainer").innerHTML = "";
        questionCounter = 0;
        updateQuestionNumber();

        alert("Your quiz has been saved successfully!");

        await updateDashboard();
        showPage("dashboard");

    } catch (error) {
        console.error("Quiz saving error:", error);
        alert(error.message);
    }
});



// DELETE QUIZ

function deleteQuiz(quizId) {
    if (!confirm("Are you sure you want to delete this quiz?")) {
        return;
    }

    quizzes = quizzes.filter(quiz => quiz.id !== quizId);

    saveQuizzes();
    updateDashboard();
}



// HOST QUIZ

async function hostQuiz(quizId) {
    currentQuiz = quizzes.find(quiz => quiz.id === quizId);

    if (!currentQuiz) {
        alert("Quiz not found!");
        return;
    }

    try {
       const token = localStorage.getItem("quizMasterToken");

const response = await fetch("http://localhost:8080/api/games", {
    method: "POST",
    headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify({
        quiz: currentQuiz
    })
});

        if (!response.ok) {
            throw new Error("Could not create the game.");
        }

        const data = await response.json();

        currentPin = data.pin;
        players = [];

        // HOST JOINS THE GAME
        socket.emit("host-join-game", { pin: currentPin }, (result) => {

            if (!result.success) {
                alert(result.message);
                return;
            }

            isHost = true;

            document.getElementById("hostQuizTitle").textContent =
                currentQuiz.title;

            document.getElementById("displayPin").textContent =
                currentPin;

            document.getElementById("hostPlayerCount").textContent = "0";

            document.getElementById("hostQuestionCount").textContent =
                currentQuiz.questions.length;

            document.getElementById("playerWaitingList").innerHTML =
                "<p>Waiting for players to join...</p>";

            document.getElementById("startGameBtn").disabled = false;

            showPage("host");

            alert("Your live game has been created!");
        });

    } catch (error) {
        console.error("Host game error:", error);
        alert("Could not connect to QuizMaster backend. Check your server.");
    }
}


// RECEIVE PLAYER UPDATES FROM BACKEND

socket.on("players-updated", (updatedPlayers) => {
    players = updatedPlayers;
    updateHostPlayers();
});



// RECEIVE LIVE GAME ON PLAYER SCREEN

socket.on("game-started", (gameData) => {

    // Hosts must remain on the host screen
    if (isHost) return;

    currentQuiz = gameData;

    currentQuestionIndex = 0;
    playerScore = 0;

    currentPlayer = currentPlayer || "Player";

    showPage("play");
    showQuestion();
});



function copyPin() {
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(currentPin)
            .then(() => alert("Game PIN copied!"))
            .catch(() => alert("Copy this PIN: " + currentPin));
    } else {
        alert("Your game PIN is: " + currentPin);
    }
}



// PLAYER JOIN

document.getElementById("joinForm").addEventListener("submit", function(event) {
    event.preventDefault();

    const pin = document.getElementById("gamePin").value.trim();
    const nickname = document.getElementById("playerName").value.trim();

    if (!/^\d{6}$/.test(pin)) {
        alert("Please enter a valid 6-digit PIN.");
        return;
    }

    if (!nickname) {
        alert("Please enter your nickname.");
        return;
    }

    // Ask the backend to join the game
    socket.emit("join-game", { pin, nickname }, (result) => {

        if (!result.success) {
            alert(result.message);
            return;
        }

        // Save the player's information
           currentPin = pin;
           isHost = false;
           currentPlayer = result.player.nickname;

        document.getElementById("waitingMessage").textContent =
            `Welcome ${currentPlayer}! Waiting for the host to start.`;

        showPage("waiting");

        this.reset();
    });
});



function updateHostPlayers() {
    document.getElementById("hostPlayerCount").textContent = players.length;

    const list = document.getElementById("playerWaitingList");
    list.innerHTML = "";

    if (players.length === 0) {
        list.innerHTML = "<p>Waiting for players to join...</p>";
        return;
    }

    players.forEach(player => {
        const item = document.createElement("div");
        item.className = "waiting-player";

        item.innerHTML = `
            <span>👤 ${player.nickname || player.name}</span>
            <strong>🏆 ${player.score || 0} points</strong>
        `;

        list.appendChild(item);
    });
}



 // START GAME

function startGame() {
    if (!currentQuiz) return;

    if (players.length === 0) {
        alert("Wait for at least one player to join.");
        return;
    }

    clearInterval(timerInterval);

    socket.emit("start-game", { pin: currentPin }, (result) => {

        if (!result.success) {
            alert(result.message);
            return;
        }

        gameCount++;
        localStorage.setItem("quizMasterGames", gameCount);

        currentQuestionIndex = 0;
        playerScore = 0;

        document.getElementById("startGameBtn").disabled = true;

        alert("The live game has started!");

        // Admin remains on the host screen.
    });
}



// DISPLAY QUESTION

function showQuestion() {
    clearInterval(timerInterval);

    if (currentQuestionIndex >= currentQuiz.questions.length) {
        finishGame();
        return;
    }

    const question = currentQuiz.questions[currentQuestionIndex];

    document.getElementById("questionProgress").textContent =
        `Question ${currentQuestionIndex + 1} of ${currentQuiz.questions.length}`;

    document.getElementById("questionText").textContent = question.question;

    document.getElementById("progressBar").style.width =
        `${((currentQuestionIndex + 1) / currentQuiz.questions.length) * 100}%`;

    document.getElementById("answerFeedback").textContent = "";

    const optionsContainer = document.getElementById("answerOptions");
    optionsContainer.innerHTML = "";

    question.options.forEach((option, index) => {
        const button = document.createElement("button");

        button.className = "answer-btn";
        button.textContent = `${String.fromCharCode(65 + index)}. ${option}`;

        button.addEventListener("click", () => selectAnswer(index));

        optionsContainer.appendChild(button);
    });

    timeRemaining = currentQuiz.time;
    document.getElementById("timerDisplay").textContent = `${timeRemaining}s`;

    timerInterval = setInterval(() => {
        timeRemaining--;

        document.getElementById("timerDisplay").textContent =
            `${timeRemaining}s`;

        if (timeRemaining <= 0) {
            clearInterval(timerInterval);
            lockAnswers();
            document.getElementById("answerFeedback").textContent =
                "⏰ Time is up!";
            setTimeout(nextQuestion, 1200);
        }
    }, 1000);
}


// SELECT ANSWER

function selectAnswer(selectedIndex) {
    clearInterval(timerInterval);

    const buttons = document.querySelectorAll(".answer-btn");

    buttons.forEach(button => {
        button.disabled = true;
    });

    socket.emit("submit-answer", {
        pin: currentPin,
        questionIndex: currentQuestionIndex,
        selectedIndex: selectedIndex
    }, (result) => {

        if (!result.success) {
            document.getElementById("answerFeedback").textContent =
                result.message;
            return;
        }

        playerScore = result.score;

        if (result.correct) {
            document.getElementById("answerFeedback").textContent =
                `🎉 Correct! +${result.points} points`;
        } else {
            document.getElementById("answerFeedback").textContent =
                "❌ Not quite! Better luck next time.";
        }

        setTimeout(nextQuestion, 1500);
    });
}



function lockAnswers() {
    document.querySelectorAll(".answer-btn").forEach(button => {
        button.disabled = true;
    });
}


// NEXT QUESTION

function nextQuestion() {
    currentQuestionIndex++;
    showQuestion();
}


// FINISH GAME

function finishGame() {
    clearInterval(timerInterval);

    document.getElementById("finalScore").textContent =
        `Your Score: ${playerScore}`;

    document.getElementById("finalMessage").textContent =
        `Well done, ${currentPlayer}! Thanks for playing QuizMaster.`;

    showPage("results");

    currentQuiz = null;
    currentPin = null;
    players = [];
}


// INITIALIZE

updateDashboard();


// CREATE FIRST QUESTION WHEN OPENING THE EDITOR

const originalCreateButton = document.querySelector(
    '.dashboard-actions .primary-btn'
);

originalCreateButton.addEventListener("click", () => {
    document.getElementById("quizForm").reset();
    document.getElementById("questionContainer").innerHTML = "";
    questionCounter = 0;
    updateQuestionNumber();
    addQuestion();
});


// PLAYER AVATAR SELECTION

let selectedAvatar = "😀";

function selectAvatar(avatar, button) {

    // Save the selected avatar
    selectedAvatar = avatar;

    // Remove previous selection
    document.querySelectorAll(".avatar-btn").forEach(btn => {
        btn.classList.remove("selected", "dancing");
    });

    // Highlight the selected avatar
    button.classList.add("selected");

    // Make the avatar dance
    button.classList.add("dancing");

    // Stop dancing after one second
    setTimeout(() => {
        button.classList.remove("dancing");
    }, 1000);
}