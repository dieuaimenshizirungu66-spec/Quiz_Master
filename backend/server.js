require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const mongoose = require("mongoose");
const authRoutes = require("./routes/authRoutes");
const hostInvitationRoutes = require("./routes/hostInvitationRoutes");
const Quiz = require("./models/Quiz");
const { protect, authorize } = require("./middleware/authMiddleware");

// CONNECT TO MONGODB
mongoose.connect(process.env.DATABASE_URL)
    .then(() => {
        console.log("MongoDB connected successfully!");
    })
    .catch((error) => {
        console.error("MongoDB connection error:", error);
    });

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/host-invitations", hostInvitationRoutes);

const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Store active games
const games = new Map();

// Generate a six-digit PIN
function generatePIN() {
    let pin;

    do {
        pin = String(Math.floor(100000 + Math.random() * 900000));
    } while (games.has(pin));

    return pin;
}

// Test backend
app.get("/", (req, res) => {
    res.send("QuizMaster Backend is running!");
});


 // CREATE A GAME
app.post(
    "/api/games",
    protect,
    authorize("host", "superadmin"),
    async (req, res) => {
        try {
            const { quiz } = req.body;

            if (
                !quiz ||
                !quiz.title ||
                !quiz.questions ||
                quiz.questions.length === 0
            ) {
                return res.status(400).json({
                    message: "A quiz with at least one question is required."
                });
            }

            // SAVE QUIZ TO MONGODB
            const savedQuiz = await Quiz.create({
                title: quiz.title,
                questions: quiz.questions,
                time: quiz.time,
                createdBy: req.user._id
            });

            // GENERATE GAME PIN
            const pin = generatePIN();

            // STORE ACTIVE GAME
            games.set(pin, {
                title: quiz.title,
                questions: quiz.questions,
                time: quiz.time,
                players: [],
                currentQuestion: 0,
                status: "waiting",
                hostId: null,
                quizId: savedQuiz._id,
                accountHostId: req.user._id
            });

            res.status(201).json({
                message: "Game created successfully!",
                pin,
                quizId: savedQuiz._id
            });

        } catch (error) {
            console.error("Game creation error:", error);

            res.status(500).json({
                message: "Could not create game."
            });
        }
    }
);

// GET QUIZZES BELONGING TO THE LOGGED-IN USER
app.get(
    "/api/quizzes",
    protect,
    authorize("host", "superadmin"),
    async (req, res) => {
        try {
            let quizzes;

            if (req.user.role === "superadmin") {
                // Super Admin can see all quizzes
                quizzes = await Quiz.find()
                    .sort({ createdAt: -1 });
            } else {
                // Hosts can see only their own quizzes
                quizzes = await Quiz.find({
                    createdBy: req.user._id
                }).sort({ createdAt: -1 });
            }

            res.status(200).json({
                success: true,
                count: quizzes.length,
                quizzes
            });

        } catch (error) {
            console.error("Fetching quizzes error:", error);

            res.status(500).json({
                message: "Could not fetch quizzes."
            });
        }
    }
);


// SAVE A NEW QUIZ TO MONGODB
app.post(
    "/api/quizzes",
    protect,
    authorize("host", "superadmin"),
    async (req, res) => {
        try {
            const { title, description, questions, time } = req.body;

            if (!title || !questions || questions.length === 0) {
                return res.status(400).json({
                    message: "A quiz title and at least one question are required."
                });
            }

            const savedQuiz = await Quiz.create({
                title,
                description,
                questions,
                time,
                createdBy: req.user._id
            });

            res.status(201).json({
                success: true,
                message: "Quiz saved successfully!",
                quiz: savedQuiz
            });

        } catch (error) {
            console.error("Quiz saving error:", error);

            res.status(500).json({
                message: "Could not save quiz."
            });
        }
    }
);



// Socket.IO connections
io.on("connection", (socket) => {
    console.log("A user connected:", socket.id);

        // Host joins a game
    socket.on("host-join-game", ({ pin }, callback) => {
        const game = games.get(String(pin));

        if (!game) {
            return callback({
                success: false,
                message: "Invalid game PIN!"
            });
        }

        socket.join(String(pin));
        socket.data.gamePIN = String(pin);
        game.hostId = socket.id;

        callback({
            success: true,
            message: "Host successfully joined the game!"
        });

        io.to(String(pin)).emit("players-updated", game.players);
    });

    // Player joins a game
    socket.on("join-game", ({ pin, nickname }, callback) => {
        const game = games.get(String(pin));

        if (!game) {
            return callback({
                success: false,
                message: "Invalid game PIN!"
            });
        }

        if (!nickname || !nickname.trim()) {
            return callback({
                success: false,
                message: "Please enter a nickname!"
            });
        }

        const player = {
            id: socket.id,
            nickname: nickname.trim(),
            score: 0
        };

        game.players.push(player);
        socket.join(String(pin));
        socket.data.gamePIN = String(pin);

        io.to(String(pin)).emit("players-updated", game.players);

        callback({
            success: true,
            message: "Successfully joined!",
            player
        });
    });


    // Host starts the game
    socket.on("start-game", ({ pin }, callback) => {
        const game = games.get(String(pin));

        if (!game) {
            return callback({
                success: false,
                message: "Game not found!"
            });
        }

        if (socket.id !== game.hostId) {
            return callback({
                success: false,
                message: "Only the host can start the game!"
            });
        }

        game.status = "playing";
        game.currentQuestion = 0;

        io.to(String(pin)).emit("game-started", {
            title: game.title,
            questions: game.questions,
            time: game.time
        });

        callback({
            success: true,
            message: "Game started successfully!"
        });
    });


    // PLAYER SUBMITS AN ANSWER
    socket.on("submit-answer", ({ pin, questionIndex, selectedIndex }, callback) => {
        const game = games.get(String(pin));

        if (!game || socket.data.gamePIN !== String(pin)) {
            return callback({
                success: false,
                message: "Game not found!"
            });
        }

        const player = game.players.find(
            player => player.id === socket.id
        );

        if (!player) {
            return callback({
                success: false,
                message: "Player not found!"
            });
        }

        if (game.status !== "playing") {
            return callback({
                success: false,
                message: "The game is not running!"
            });
        }

        if (
            !Number.isInteger(questionIndex) ||
            questionIndex < 0 ||
            questionIndex >= game.questions.length
        ) {
            return callback({
                success: false,
                message: "Invalid question!"
            });
        }

        const question = game.questions[questionIndex];

        if (
            !Number.isInteger(selectedIndex) ||
            selectedIndex < 0 ||
            selectedIndex >= question.options.length
        ) {
            return callback({
                success: false,
                message: "Invalid answer!"
            });
        }

        player.answeredQuestions = player.answeredQuestions || [];

        if (player.answeredQuestions.includes(questionIndex)) {
            return callback({
                success: false,
                message: "You already answered this question!"
            });
        }

        const isCorrect = selectedIndex === question.correctAnswer;
        const points = isCorrect ? 100 : 0;

        player.score += points;
        player.answeredQuestions.push(questionIndex);

        const publicPlayers = game.players.map(player => ({
            id: player.id,
            nickname: player.nickname,
            score: player.score
        }));

        io.to(String(pin)).emit("players-updated", publicPlayers);

        callback({
            success: true,
            correct: isCorrect,
            points,
            score: player.score
        });
    });



    socket.on("disconnect", () => {
        const pin = socket.data.gamePIN;
        if (!pin) return;

        const game = games.get(pin);
        if (!game) return;

        game.players = game.players.filter(
            player => player.id !== socket.id
        );

        io.to(pin).emit("players-updated", game.players);
    });
});

// Start server
const PORT = process.env.PORT || 8080;

server.listen(PORT, "0.0.0.0", () => {
    console.log(`QuizMaster server running on port ${PORT}`);
});