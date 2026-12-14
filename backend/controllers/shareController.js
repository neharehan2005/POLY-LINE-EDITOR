const crypto = require("crypto");
const mongoose = require("mongoose");
const Drawing = require("../models/Drawing");

// Public ko sirf ye fields dikhengi (userId wagera nahi)
const PUBLIC_FIELDS = "title points color thickness pointColor pointRadius createdAt -_id";

const findOwn = (req) => {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  return Drawing.findOne({ _id: req.params.id, userId: req.user.id });
};

// POST /api/drawings/:id/share  (login zaroori)
const createShareLink = async (req, res) => {
  try {
    const drawing = await findOwn(req);
    if (!drawing) return res.status(404).json({ message: "Drawing not found" });

    if (!drawing.shareId) {
      drawing.shareId = crypto.randomBytes(12).toString("hex");
      await drawing.save();
    }
    return res.status(200).json({ shareId: drawing.shareId });
  } catch (error) {
    console.error("Share error:", error.message);
    return res.status(500).json({ message: "Server error" });
  }
};

// DELETE /api/drawings/:id/share  (optional: sharing band karna)
const removeShareLink = async (req, res) => {
  try {
    const drawing = await findOwn(req);
    if (!drawing) return res.status(404).json({ message: "Drawing not found" });
    drawing.shareId = undefined;
    await drawing.save();
    return res.status(200).json({ message: "Sharing stopped" });
  } catch (error) {
    console.error("Share error:", error.message);
    return res.status(500).json({ message: "Server error" });
  }
};

// GET /api/share/:shareId  (PUBLIC, bina login)
const getSharedDrawing = async (req, res) => {
  try {
    const drawing = await Drawing.findOne({ shareId: req.params.shareId }).select(PUBLIC_FIELDS);
    if (!drawing) {
      return res.status(404).json({ message: "This share link is invalid or has been removed" });
    }
    return res.status(200).json({ drawing });
  } catch (error) {
    console.error("Share error:", error.message);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = { createShareLink, removeShareLink, getSharedDrawing };