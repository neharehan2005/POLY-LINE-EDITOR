// Member 3: Save / Load for the Polyline Editor.
// Load this AFTER script.js in index.html.
(() => {
  const API = 'http://localhost:5000/api/drawings'; // check against server.js
  const TOKEN_KEY = 'polyline_token';               // same key as auth.js

  // ----- Connection to script.js -----
  // Includes the line still being drawn; sends only x and y
  const getDrawingData = () => ({
    points: [...polylines, currentPolyline]
      .filter((line) => line.length > 0)
      .map((line) => line.map(({ x, y }) => ({ x, y }))),
    color: lineColor,
    thickness: lineWidth,
    pointColor,
    pointRadius,
  });

  function setDrawingData(drawing) {
    polylines = (drawing.points || []).map((line) => line.map(({ x, y }) => ({ x, y })));
    currentPolyline = [];
    selectedPoint = hoveredPoint = mousePos = null;
    undoStack = []; // so Undo cannot bring back the previous drawing
    redoStack = [];

    lineColor = drawing.color ?? lineColor;
    lineWidth = drawing.thickness ?? lineWidth;
    pointColor = drawing.pointColor ?? pointColor;
    pointRadius = drawing.pointRadius ?? pointRadius;
    document.getElementById('lineColor').value = lineColor;
    document.getElementById('lineWidth').value = lineWidth;
    document.getElementById('pointColor').value = pointColor;
    document.getElementById('pointRadius').value = pointRadius;

    setMode('draw');
    redraw();
  }

  // Protected page: no token means go to login
  if (!localStorage.getItem(TOKEN_KEY)) {
    location.href = 'login.html';
    return;
  }

  // Build the toolbar above the editor
  const bar = document.createElement('div');
  bar.className = 'drawing-bar';
  bar.innerHTML = `
    <input type="text" id="drawingTitle" placeholder="Drawing title" maxlength="100">
    <button type="button" id="saveBtn">Save</button>
    <button type="button" id="newBtn">New</button>
    <select id="drawingList"></select>
    <button type="button" id="loadBtn">Load</button>
    <p id="apiMessage" role="status"></p>`;
  document.querySelector('.editor-container h1').after(bar);

  resizeCanvas(); // the toolbar moves the canvas, so measure it again

  const $ = (id) => document.getElementById(id);
  let currentId = null; // null = not saved yet

  function showMessage(text, isError = false) {
    $('apiMessage').textContent = text;
    $('apiMessage').style.color = isError ? '#c62828' : '#2e7d32';
  }

  async function request(path = '', options = {}) {
    let res;
    try {
      res = await fetch(API + path, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY)}`,
        },
      });
    } catch {
      throw new Error('Cannot reach the server. Is it running, with CORS enabled?');
    }

    if (res.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      location.href = 'login.html';
      throw new Error('Session expired. Log in again.');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
    return data;
  }

  async function refreshList() {
    const data = await request();
    const drawings = Array.isArray(data) ? data : data.drawings || [];
    const list = $('drawingList');
    list.replaceChildren(new Option('Select a drawing', ''));
    drawings.forEach((d) => list.add(new Option(d.title, d._id)));
    list.value = currentId || '';
  }

  async function save() {
    const title = $('drawingTitle').value.trim();
    if (!title) return showMessage('Enter a title before saving.', true);

    $('saveBtn').disabled = true; // stops double saves
    try {
      const data = await request(currentId ? `/${currentId}` : '', {
        method: currentId ? 'PUT' : 'POST',
        body: JSON.stringify({ title, ...getDrawingData() }),
      });
      currentId = (data.drawing || data)._id || currentId;
      showMessage('Drawing saved.');
      await refreshList();
    } catch (err) {
      showMessage(err.message, true);
    } finally {
      $('saveBtn').disabled = false;
    }
  }

  async function load(id) {
    if (!id) return showMessage('Select a drawing to load.', true);
    try {
      const data = await request(`/${id}`);
      const drawing = data.drawing || data;
      setDrawingData(drawing);
      currentId = drawing._id;
      $('drawingTitle').value = drawing.title;
      $('drawingList').value = currentId;
      showMessage('Drawing loaded.');
    } catch (err) {
      showMessage(err.message, true);
    }
  }

  $('saveBtn').addEventListener('click', save);
  $('loadBtn').addEventListener('click', () => load($('drawingList').value));
  $('newBtn').addEventListener('click', () => {
    currentId = null;
    $('drawingTitle').value = '';
    $('drawingList').value = '';
    setDrawingData({ points: [] });
    showMessage('');
  });

  // Stop typing here from triggering editor shortcuts (e.g. "q" quits the app)
  ['drawingTitle', 'drawingList'].forEach((id) =>
    $(id).addEventListener('keydown', (e) => e.stopPropagation())
  );

  // Lets My Drawings (Member 5) open one with index.html?id=DRAWING_ID
  const startId = new URLSearchParams(location.search).get('id');
  refreshList()
    .then(() => startId && load(startId))
    .catch((err) => showMessage(err.message, true));
})();