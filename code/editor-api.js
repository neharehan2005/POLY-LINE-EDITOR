
(function () {
  "use strict";

  const API = "/drawings";
  let currentId = null;

  if (!window.Auth || !Auth.isLoggedIn()) {
    window.location.href = "login.html";
    return;
  }

  async function request(path, options = {}) {
    const response = await Auth.authFetch(API + path, options);
    const text = await response.text();

    let data = {};

    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error("Invalid server response");
    }

    if (!response.ok) {
      throw new Error(data.message || "Request failed");
    }

    return data;
  }

  function getDrawingData() {
    const allLines = [...polylines, currentPolyline];

    return {
      points: allLines
        .filter(line => line && line.length > 0)
        .map(line => line.map(point => ({
          x: Number(point.x),
          y: Number(point.y)
        }))),
      color: lineColor,
      thickness: lineWidth,
      pointColor: pointColor,
      pointRadius: pointRadius
    };
  }

  function setDrawingData(drawing) {
    polylines = (drawing.points || []).map(line =>
      line.map(point => ({
        x: point.x,
        y: point.y
      }))
    );

    currentPolyline = [];
    selectedPoint = null;

    lineColor = drawing.color || "#333333";
    lineWidth = drawing.thickness || 2;
    pointColor = drawing.pointColor || "#000000";
    pointRadius = drawing.pointRadius || 4;

    document.getElementById("lineColor").value = lineColor;
    document.getElementById("lineWidth").value = lineWidth;
    document.getElementById("pointColor").value = pointColor;
    document.getElementById("pointRadius").value = pointRadius;

    if (typeof saveState === "function") saveState();

    redraw();
  }

  function setStatus(message) {
    document.getElementById("drawingStatus").textContent = message;
  }

  async function refreshList() {
    const select = document.getElementById("drawingList");

    try {
      const data = await request("");

      select.innerHTML =
        '<option value="">Select a drawing</option>';

      (data.drawings || []).forEach(drawing => {
        const option = document.createElement("option");

        option.value = drawing._id;
        option.textContent = drawing.title;

        select.appendChild(option);
      });

      if (currentId) {
        select.value = currentId;
      }

    } catch (error) {
      setStatus(error.message);
    }
  }

  // SAVE DRAWING WITH DUPLICATE NAME PREVENTION
  async function saveDrawing() {
    const titleInput = document.getElementById("drawingTitle");
    const title = titleInput.value.trim();

    if (!title) {
      alert("Please enter a drawing title.");
      titleInput.focus();
      return;
    }

    const drawingData = getDrawingData();

    if (!drawingData.points.length) {
      alert("Please draw something before saving.");
      return;
    }

    try {
      // Get all existing drawings
      const existingData = await request("");
      const drawings = existingData.drawings || [];

      // Normalize names for comparison
      const normalizeName = name =>
        name.trim().replace(/\s+/g, " ").toLowerCase();

      // Check whether another drawing has the same name
      const duplicate = drawings.find(drawing =>
        normalizeName(drawing.title) === normalizeName(title) &&
        drawing._id !== currentId
      );

      if (duplicate) {
        alert(
          "A drawing with this name already exists. Please choose another name."
        );

        titleInput.focus();
        return;
      }

      // Save new drawing or update existing drawing
      const data = await request(
        currentId ? "/" + currentId : "",
        {
          method: currentId ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            title,
            ...drawingData
          })
        }
      );

      currentId = data.drawing._id;

      setStatus("Drawing saved successfully!");

      await refreshList();

    } catch (error) {
      setStatus(error.message);
      alert(error.message);
    }
  }

  // OPEN DRAWING
  async function openDrawing() {
    const id = document.getElementById("drawingList").value;

    if (!id) {
      alert("Please select a drawing to open.");
      return;
    }

    try {
      const data = await request("/" + id);

      setDrawingData(data.drawing);

      currentId = data.drawing._id;

      document.getElementById("drawingTitle").value =
        data.drawing.title;

      setStatus("Drawing opened successfully!");

    } catch (error) {
      alert(error.message);
    }
  }

  // DELETE DRAWING
  async function deleteDrawing() {
    const id = document.getElementById("drawingList").value;

    if (!id) {
      alert("Please select a drawing to delete.");
      return;
    }

    const confirmed = confirm(
      "Are you sure you want to permanently delete this drawing?"
    );

    if (!confirmed) return;

    try {
      await request("/" + id, {
        method: "DELETE"
      });

      if (currentId === id) {
        currentId = null;

        document.getElementById("drawingTitle").value = "";

        polylines = [];
        currentPolyline = [];
        selectedPoint = null;

        redraw();
      }

      setStatus("Drawing deleted successfully!");

      await refreshList();

    } catch (error) {
      alert(error.message);
    }
  }

  // NEW DRAWING
  function newDrawing() {
    currentId = null;

    document.getElementById("drawingTitle").value = "";
    document.getElementById("drawingList").value = "";

    polylines = [];
    currentPolyline = [];
    selectedPoint = null;

    redraw();

    setStatus("New drawing");
  }

  // CREATE TOOLBAR
  function createToolbar() {
    const toolbar = document.createElement("div");

    toolbar.id = "drawingToolbar";
    toolbar.className = "drawing-bar";

    toolbar.innerHTML = `
      <input
        id="drawingTitle"
        type="text"
        placeholder="Drawing title"
      >

      <button
        id="saveDrawingBtn"
        class="mode-btn primary">
        Save Drawing
      </button>

      <button
        id="newDrawingBtn"
        class="mode-btn">
        New Drawing
      </button>

      <select id="drawingList">
        <option value="">Select a drawing</option>
      </select>

      <button
        id="openDrawingBtn"
        class="mode-btn">
        Open Drawing
      </button>

      <button
        id="deleteDrawingBtn"
        class="mode-btn danger">
        Delete Drawing
      </button>

      <span id="drawingStatus">
        Ready
      </span>
    `;

    const topBar = document.querySelector(".top-bar");

    if (topBar) {
      topBar.insertAdjacentElement("afterend", toolbar);
    } else {
      document.querySelector(".editor-container")
        .appendChild(toolbar);
    }

    document.getElementById("saveDrawingBtn")
      .addEventListener("click", saveDrawing);

    document.getElementById("newDrawingBtn")
      .addEventListener("click", newDrawing);

    document.getElementById("openDrawingBtn")
      .addEventListener("click", openDrawing);

    document.getElementById("deleteDrawingBtn")
      .addEventListener("click", deleteDrawing);
  }

  // INITIALIZE
  async function initialize() {
    createToolbar();
    await refreshList();
  }

  initialize();

})();
