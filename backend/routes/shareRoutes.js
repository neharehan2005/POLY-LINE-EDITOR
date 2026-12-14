const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");
const { createShareLink, removeShareLink, getSharedDrawing } = require("../controllers/shareController");

router.get("/share/:shareId", getSharedDrawing);                // PUBLIC
router.post("/drawings/:id/share", protect, createShareLink);   // login zaroori
router.delete("/drawings/:id/share", protect, removeShareLink); // login zaroori

module.exports = router;