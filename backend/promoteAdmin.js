
require("dotenv").config();

const mongoose = require("mongoose");
const User = require("./models/User");

async function promoteAdmin() {
    try {
        await mongoose.connect(process.env.DATABASE_URL);

        // USE YOUR OWN REGISTERED EMAIL
        const adminEmail = process.env.SUPERADMIN_EMAIL;
        if (!adminEmail) {
    throw new Error("SUPERADMIN_EMAIL is missing from .env");
}

        const user = await User.findOneAndUpdate(
            { email: adminEmail.trim().toLowerCase() },
            { role: "superadmin" },
            { new: true, runValidators: true }
        );

        if (!user) {
            console.log("User not found. Check your registered email.");
            return;
        }

        console.log("Super Admin account created successfully!");
        console.log("Name:", user.fullName);
        console.log("Role:", user.role);

    } catch (error) {
        console.error("Admin promotion error:", error);
    } finally {
        await mongoose.disconnect();
    }
}

promoteAdmin();
