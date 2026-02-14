import express from "express";
import mongoose from "mongoose";
import Task from "../models/Task.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

/**
 * Helper: check if logged-in user can modify task
 * (creator OR assigned user)
 */
const canAccessTask = (task, userId) => {
  const uid = userId.toString();
  const createdBy = task.createdBy?.toString();
  const assignedTo = task.assignedTo?.toString();
  return uid === createdBy || uid === assignedTo;
};

/**
 * POST /api/tasks
 * Create task (Protected)
 */
router.post("/", protect, async (req, res) => {
  try {
    const { title, description, dueDate, assignedTo } = req.body;

    if (!title || !dueDate || !assignedTo) {
      return res.status(400).json({
        success: false,
        message: "Title, dueDate and assignedTo are required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignedTo id",
      });
    }

    const task = await Task.create({
      title: title.trim(),
      description: description?.trim() || "",
      dueDate, // expect YYYY-MM-DD or valid date string
      assignedTo,
      createdBy: req.user._id,
      status: "pending",
    });

    return res.status(201).json({
      success: true,
      message: "Task created successfully",
      task,
    });
  } catch (error) {
    console.error("Create task error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while creating task",
    });
  }
});

/**
 * GET /api/tasks/my
 * Get tasks where I am creator OR assigned user
 * Optional query: status, search, sort
 */
router.get("/my", protect, async (req, res) => {
  try {
    const { status, search, sort } = req.query;

    const filter = {
      $or: [{ createdBy: req.user._id }, { assignedTo: req.user._id }],
    };

    if (status && status !== "all") {
      filter.status = status;
    }

    if (search) {
      const q = search.trim();
      filter.$and = [
        {
          $or: [
            { title: { $regex: q, $options: "i" } },
            { description: { $regex: q, $options: "i" } },
          ],
        },
      ];
    }

    let sortObj = { createdAt: -1 };
    // sort options used by frontend: dueAsc | dueDesc | newest
    if (sort === "dueAsc") sortObj = { dueDate: 1 };
    if (sort === "dueDesc") sortObj = { dueDate: -1 };
    if (sort === "newest") sortObj = { createdAt: -1 };

    const tasks = await Task.find(filter)
      .populate("assignedTo", "_id name email")
      .sort(sortObj);

    return res.status(200).json({
      success: true,
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    console.error("Get my tasks error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching tasks",
    });
  }
});

/**
 * GET /api/tasks
 * (Optional) list all tasks (still protected)
 * If you don't need this, you can remove. Keeping safe.
 */
router.get("/", protect, async (req, res) => {
  try {
    const tasks = await Task.find()
      .populate("assignedTo", "_id name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    console.error("Get tasks error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching tasks",
    });
  }
});

/**
 * PATCH /api/tasks/:id/status
 * Update ONLY status (Protected)
 */
router.patch("/:id/status", protect, async (req, res) => {
  try {
    const { status } = req.body;
    const { id } = req.params;

    const allowed = ["pending", "in_progress", "completed"];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status value",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid task id" });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    if (!canAccessTask(task, req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    task.status = status;
    await task.save();

    return res.status(200).json({
      success: true,
      message: "Task status updated",
      task,
    });
  } catch (error) {
    console.error("Update status error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while updating status",
    });
  }
});

/**
 * ✅ NEW: PUT /api/tasks/:id
 * Full update (title/description/dueDate/assignedTo)
 */
router.put("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, dueDate, assignedTo } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid task id" });
    }

    const task = await Task.findById(id);
    if (!task) return res.status(404).json({ success: false, message: "Task not found" });

    if (!canAccessTask(task, req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    if (title !== undefined) task.title = title.trim();
    if (description !== undefined) task.description = description?.trim() || "";
    if (dueDate !== undefined) task.dueDate = dueDate; // frontend sends YYYY-MM-DD
    if (assignedTo !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
        return res.status(400).json({ success: false, message: "Invalid assignedTo id" });
      }
      task.assignedTo = assignedTo;
    }

    await task.save();

    const updated = await Task.findById(task._id).populate("assignedTo", "_id name email");

    return res.status(200).json({
      success: true,
      message: "Task updated",
      task: updated,
    });
  } catch (error) {
    console.error("PUT update task error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while updating task",
    });
  }
});

/**
 * ✅ NEW: PATCH /api/tasks/:id
 * Partial update (same as PUT, but PATCH method)
 * So frontend koi bhi use kare, it will work.
 */
router.patch("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, dueDate, assignedTo } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid task id" });
    }

    const task = await Task.findById(id);
    if (!task) return res.status(404).json({ success: false, message: "Task not found" });

    if (!canAccessTask(task, req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    if (title !== undefined) task.title = title.trim();
    if (description !== undefined) task.description = description?.trim() || "";
    if (dueDate !== undefined) task.dueDate = dueDate;
    if (assignedTo !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
        return res.status(400).json({ success: false, message: "Invalid assignedTo id" });
      }
      task.assignedTo = assignedTo;
    }

    await task.save();

    const updated = await Task.findById(task._id).populate("assignedTo", "_id name email");

    return res.status(200).json({
      success: true,
      message: "Task updated",
      task: updated,
    });
  } catch (error) {
    console.error("PATCH update task error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while updating task",
    });
  }
});

/**
 * DELETE /api/tasks/:id
 * Delete task (Protected)
 */
router.delete("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid task id" });
    }

    const task = await Task.findById(id);
    if (!task) return res.status(404).json({ success: false, message: "Task not found" });

    if (!canAccessTask(task, req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    await task.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Task deleted successfully",
    });
  } catch (error) {
    console.error("Delete task error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while deleting task",
    });
  }
});

export default router;
