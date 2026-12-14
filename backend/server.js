require("dotenv").config();

const path = require("path");
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const drawingRoutes = require("./routes/drawingRoutes");
const shareRoutes = require("./routes/shareRoutes");
const protect = require("./middleware/authMiddleware");
const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Frontend (code folder) isi server se chalega
app.use(express.static(path.join(__dirname, "..", "code")));

// Authentication routes
app.use("/api/auth", authRoutes);

// Drawing routes
app.use("/api/drawings", drawingRoutes);

// Share routes (public view + share link banana)
app.use("/api", shareRoutes);

// Test routes
app.get("/api/health", (req, res) => {
  res.send("Polyline Editor API is running!");
});
app.get("/api/auth/protected", protect, (req, res) => {
  res.json({
    message: "Access granted",
    userId: req.user.id,
  });
});

// Galat API URL par JSON 404
app.use("/api", (req, res) => {
  res.status(404).json({ message: "API route not found" });
});

// Global error handler (sab routes ke baad)
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON in request body" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ message: "Drawing is too large (max 1MB)" });
  }
  console.error(err);
  res.status(500).json({ message: "Server error" });
});

// Start server after connecting to MongoDB
const startServer = async () => {
  await connectDB();

  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();