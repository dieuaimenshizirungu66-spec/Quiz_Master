
const express = require("express");
const crypto = require("crypto");

const HostInvitation = require("../models/HostInvitation");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// GENERATE HOST INVITATION CODE
router.post(
    "/create",
    protect,
    authorize("superadmin"),
    async (req, res) => {
        try {
            // Generate a secure random code
            const code = crypto.randomBytes(16)
                .toString("hex")
                .toUpperCase();

            // Hash the code before storing it
            const codeHash = crypto
                .createHash("sha256")
                .update(code)
                .digest("hex");

            // Create invitation (valid for 7 days)
            await HostInvitation.create({
                codeHash,
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                createdBy: req.user._id
            });

            res.status(201).json({
                message: "Host invitation created successfully!",
                invitationCode: code,
                expiresIn: "7 days"
            });

        } catch (error) {
            console.error("Invitation creation error:", error);

            res.status(500).json({
                message: "Could not create invitation."
            });
        }
    }
);


// REDEEM HOST INVITATION CODE
router.post(
    "/redeem",
    protect,
    async (req, res) => {
        try {
            const { code } = req.body;

            if (!code || typeof code !== "string") {
                return res.status(400).json({
                    message: "Invitation code is required."
                });
            }

            if (req.user.role !== "player") {
                return res.status(400).json({
                    message: "Only player accounts can become hosts."
                });
            }

            // Hash the submitted code
            const codeHash = crypto
                .createHash("sha256")
                .update(code.trim().toUpperCase())
                .digest("hex");

            // Find and claim an unused, unexpired invitation
            const invitation = await HostInvitation.findOneAndUpdate(
                {
                    codeHash,
                    usedAt: null,
                    expiresAt: { $gt: new Date() }
                },
                {
                    $set: {
                        usedAt: new Date(),
                        usedBy: req.user._id
                    }
                },
                { new: true }
            );

            if (!invitation) {
                return res.status(400).json({
                    message: "Invalid, expired, or already used invitation code."
                });
            }

            // Upgrade player account to host
            req.user.role = "host";
            await req.user.save();

            res.status(200).json({
                message: "Congratulations! Your account is now a Host.",
                user: {
                    id: req.user._id,
                    fullName: req.user.fullName,
                    email: req.user.email,
                    role: req.user.role
                }
            });

        } catch (error) {
            console.error("Invitation redemption error:", error);

            res.status(500).json({
                message: "Could not redeem invitation."
            });
        }
    }
);

module.exports = router;
