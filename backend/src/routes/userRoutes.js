import express from "express";
import User from "../models/User.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// GET /api/users (Protected)
// Returns all users (for assignment dropdown)
router.get("/", protect, async (req, res) => {
  try {
    const users = await User.find().select("_id name email").sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    console.error("Get users error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching users",
    });
  }
});

export default router;
