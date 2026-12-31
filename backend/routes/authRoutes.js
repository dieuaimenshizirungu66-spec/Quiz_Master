
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();

// GENERATE JWT TOKEN
function generateToken(user) {
    return jwt.sign(
        { id: user._id },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
    );
}

// ==========================
// USER SIGN UP
// ==========================

router.post("/signup", async (req, res) => {
    try {
        const { fullName, email, password, confirmPassword } = req.body;

        // CHECK REQUIRED FIELDS
        if (!fullName || !email || !password || !confirmPassword) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        // CHECK PASSWORD LENGTH
        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters."
            });
        }

        // CHECK PASSWORD MATCH
        if (password !== confirmPassword) {
            return res.status(400).json({
                message: "Passwords do not match."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // CHECK EXISTING USER
        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                message: "This email is already registered."
            });
        }

        // CREATE NEW USER
        const newUser = new User({
            fullName: fullName.trim(),
            email: normalizedEmail,
            password
        });

        await newUser.save();

        // GENERATE TOKEN
        const token = generateToken(newUser);

        res.status(201).json({
            message: "Account created successfully!",
            token,
            user: {
                id: newUser._id,
                fullName: newUser.fullName,
                email: newUser.email,
                role: newUser.role
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "This email is already registered."
            });
        }

        console.error("Signup error:", error);

        res.status(500).json({
            message: "Server error during registration."
        });
    }
});


// ==========================
// USER SIGN IN
// ==========================

router.post("/signin", async (req, res) => {
    try {
        const { email, password } = req.body;

        // CHECK REQUIRED FIELDS
        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        // FIND USER
        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        // CHECK PASSWORD
        const isMatch = await user.comparePassword(password);

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        // GENERATE TOKEN
        const token = generateToken(user);

        res.status(200).json({
            message: "Login successful!",
            token,
            user: {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    role: user.role
}
        });

    } catch (error) {
        console.error("Signin error:", error);

        res.status(500).json({
            message: "Server error during login."
        });
    }
});

module.exports = router;
