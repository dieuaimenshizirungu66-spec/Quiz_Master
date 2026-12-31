
require("dotenv").config();

const mongoose = require("mongoose");
const User = require("./models/User");

async function promoteAdmin() {
    try {
        await mongoose.connect(process.env.DATABASE_URL);

        // CHANGE THIS TO YOUR REGISTERED EMAIL
        const adminEmail = "YOUR_REGISTERED_EMAIL";

        const user = await User.findOneAndUpdate(
            { email: adminEmail.trim().toLowerCase() },
            { role: "admin" },
            { new: true, runValidators: true }
        );

        if (!user) {
            console.log("User not found. Check the email address.");
            return;
        }

        console.log("Admin account created successfully!");
        console.log("Name:", user.fullName);
        console.log("Role:", user.role);

    } catch (error) {
        console.error("Admin promotion error:", error);
    } finally {
        await mongoose.disconnect();
    }
}

promoteAdmin();
