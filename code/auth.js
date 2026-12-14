(function () {
  "use strict";

const API_BASE =
    location.protocol === "file:" ||
    (["localhost", "127.0.0.1"].includes(location.hostname) && location.port !== "5000")
      ? "http://localhost:5000/api"
      : "/api";

  const TOKEN_KEY = "polyline_token";
  const USER_KEY = "polyline_user";
  const LOGIN_PAGE = "login.html";
  const HOME_PAGE = "index.html";

  /* ---------- Token storage ---------- */
  function saveSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user || {}));
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function getUser() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY)) || null;
    } catch (e) {
      return null;
    }
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  function isTokenExpired(token) {
    try {
      const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      return !payload.exp || payload.exp * 1000 <= Date.now();
    } catch (e) {
      return true;
    }
  }

  function isLoggedIn() {
    const token = getToken();
    if (!token) return false;
    if (isTokenExpired(token)) {
      clearSession();
      return false;
    }
    return true;
  }

  function logout() {
    clearSession();
    window.location.href = LOGIN_PAGE;
  }

  function requireAuth() {
    if (!isLoggedIn()) {
      const here = window.location.pathname.split("/").pop() || HOME_PAGE;
      window.location.replace(LOGIN_PAGE + "?redirect=" + encodeURIComponent(here));
      return false;
    }
    return true;
  }

  function redirectIfLoggedIn() {
    if (isLoggedIn()) window.location.replace(HOME_PAGE);
  }

  function getRedirectTarget() {
    const target = new URLSearchParams(window.location.search).get("redirect");
    return target && /^[\w\-]+\.html$/.test(target) ? target : HOME_PAGE;
  }

  /* ---------- API ---------- */
  async function postJSON(path, body) {
    let res;
    try {
      res = await fetch(API_BASE + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch (e) {
      throw new Error("Cannot reach the server. Check that the backend is running.");
    }
    let data = {};
    try { data = await res.json(); } catch (e) { /* non-JSON response */ }
    if (!res.ok) throw new Error(data.message || "Something went wrong (" + res.status + ")");
    return data;
  }

  const signupRequest = (name, email, password) => postJSON("/auth/signup", { name, email, password });
  const loginRequest = (email, password) => postJSON("/auth/login", { email, password });

  async function authFetch(path, options) {
    options = options || {};
    const headers = Object.assign({ "Content-Type": "application/json" }, options.headers || {});
    headers.Authorization = "Bearer " + getToken();
    const res = await fetch(API_BASE + path, Object.assign({}, options, { headers }));
    if (res.status === 401) {
      logout();
      throw new Error("Session expired. Please log in again.");
    }
    return res;
  }

  /* ---------- Validation ---------- */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const validators = {
    name(v) {
      v = v.trim();
      if (!v) return "Name is required.";
      if (v.length < 2) return "Name must be at least 2 characters.";
      if (v.length > 50) return "Name must be 50 characters or fewer.";
      return "";
    },
    email(v) {
      v = v.trim();
      if (!v) return "Email is required.";
      if (!EMAIL_RE.test(v)) return "Enter a valid email address.";
      return "";
    },
    password(v) {
      if (!v) return "Password is required.";
      if (v.length < 8) return "Password must be at least 8 characters.";
      if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return "Use at least one letter and one number.";
      return "";
    },
    loginPassword(v) {
      return v ? "" : "Password is required.";
    },
    confirmPassword(v, form) {
      if (!v) return "Please confirm your password.";
      if (v !== form.elements.password.value) return "Passwords do not match.";
      return "";
    },
  };

  /* ---------- Form UI helpers ---------- */
  function setFieldError(input, message) {
    const group = input.closest(".field");
    const msg = group.querySelector(".field-error");
    msg.textContent = message;
    group.classList.toggle("invalid", !!message);
    input.setAttribute("aria-invalid", message ? "true" : "false");
  }

  function showFormMessage(form, text, type) {
    const box = form.querySelector(".form-message");
    box.textContent = text;
    box.className = "form-message " + (text ? type : "");
  }

  function setLoading(form, loading, label) {
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = loading;
    btn.classList.toggle("loading", loading);
    btn.textContent = loading ? "Please wait…" : label;
  }

  function attachValidation(form, rules) {
    Object.keys(rules).forEach(function (name) {
      const input = form.elements[name];
      input.addEventListener("blur", function () {
        setFieldError(input, rules[name](input.value, form));
      });
      input.addEventListener("input", function () {
        // Clear the error as soon as the user starts fixing it.
        if (input.closest(".field").classList.contains("invalid")) {
          setFieldError(input, rules[name](input.value, form));
        }
        showFormMessage(form, "", "");
      });
    });
  }

  function validateAll(form, rules) {
    let firstBad = null;
    Object.keys(rules).forEach(function (name) {
      const input = form.elements[name];
      const err = rules[name](input.value, form);
      setFieldError(input, err);
      if (err && !firstBad) firstBad = input;
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  function initPasswordToggles() {
    document.querySelectorAll(".toggle-pw").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const input = btn.parentElement.querySelector("input");
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        btn.textContent = show ? "Hide" : "Show";
        btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
      });
    });
  }

  /* ---------- Page controllers ---------- */
  function initLoginPage() {
    redirectIfLoggedIn();
    initPasswordToggles();
    const form = document.getElementById("loginForm");
    const rules = { email: validators.email, password: validators.loginPassword };
    attachValidation(form, rules);

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (!validateAll(form, rules)) return;
      setLoading(form, true, "Log In");
      try {
        const data = await loginRequest(form.elements.email.value.trim(), form.elements.password.value);
        saveSession(data.token, data.user);
        showFormMessage(form, "Login successful. Redirecting…", "success");
        window.location.href = getRedirectTarget();
      } catch (err) {
        showFormMessage(form, err.message, "error");
        setLoading(form, false, "Log In");
      }
    });
  }

  function initSignupPage() {
    redirectIfLoggedIn();
    initPasswordToggles();
    const form = document.getElementById("signupForm");
    const rules = {
      name: validators.name,
      email: validators.email,
      password: validators.password,
      confirmPassword: validators.confirmPassword,
    };
    attachValidation(form, rules);

    form.elements.password.addEventListener("input", function () {
      if (form.elements.confirmPassword.value) {
        setFieldError(form.elements.confirmPassword,
          validators.confirmPassword(form.elements.confirmPassword.value, form));
      }
    });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (!validateAll(form, rules)) return;
      setLoading(form, true, "Create Account");
      try {
        const data = await signupRequest(
          form.elements.name.value.trim(),
          form.elements.email.value.trim(),
          form.elements.password.value
        );
       
        saveSession(data.token, data.user);
        showFormMessage(form, "Account created. Redirecting…", "success");
        window.location.href = HOME_PAGE;
      } catch (err) {
        showFormMessage(form, err.message, "error");
        setLoading(form, false, "Create Account");
      }
    });
  }

  /* ---------- Public API ---------- */
  window.Auth = {
    API_BASE, getToken, getUser, isLoggedIn, requireAuth,
    logout, authFetch, saveSession, clearSession,
  };

  document.addEventListener("DOMContentLoaded", function () {
    if (document.getElementById("loginForm")) initLoginPage();
    if (document.getElementById("signupForm")) initSignupPage();
  });
})();
