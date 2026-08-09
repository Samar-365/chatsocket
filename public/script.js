// DOM Elements
const messages = document.getElementById("messages");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const usernameDisplay = document.getElementById("usernameDisplay");
const statusIndicator = document.getElementById("statusIndicator");

// Auth Modal Elements
const authOverlay = document.getElementById("authOverlay");
const authTitle = document.getElementById("authTitle");
const authSubtitle = document.getElementById("authSubtitle");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const authError = document.getElementById("authError");
const tabLogin = document.getElementById("tabLogin");
const tabRegister = document.getElementById("tabRegister");
const authUsername = document.getElementById("authUsername");
const authPassword = document.getElementById("authPassword");

// Unique ID for client session
const clientSenderId = Math.random().toString(36).substring(2, 9);

let currentMode = "login"; // 'login' or 'register'
let authToken = localStorage.getItem("chat_token");
let currentUsername = localStorage.getItem("chat_username");

let socket = null;
let reconnectTimer = null;

// Initialize state
function init() {
    if (authToken && currentUsername) {
        setAuthenticatedState(true);
        connectWebSocket();
    } else {
        setAuthenticatedState(false);
        showAuthModal();
    }
}

function setAuthenticatedState(isAuthenticated) {
    if (isAuthenticated) {
        if (usernameDisplay) usernameDisplay.innerText = currentUsername;
        if (messageInput) messageInput.disabled = false;
        if (sendBtn) sendBtn.disabled = false;
        hideAuthModal();
    } else {
        if (usernameDisplay) usernameDisplay.innerText = "...";
        if (messageInput) messageInput.disabled = true;
        if (sendBtn) sendBtn.disabled = true;
        showAuthModal();
    }
}

function showAuthModal() {
    if (authOverlay) authOverlay.classList.remove("hidden");
}

function hideAuthModal() {
    if (authOverlay) authOverlay.classList.add("hidden");
    clearAuthError();
}

function switchAuthTab(mode) {
    currentMode = mode;
    clearAuthError();

    if (mode === "login") {
        tabLogin.classList.add("active");
        tabRegister.classList.remove("active");
        authTitle.innerText = "Welcome Back";
        authSubtitle.innerText = "Sign in to join the conversation";
        authSubmitBtn.innerText = "Sign In";
    } else {
        tabRegister.classList.add("active");
        tabLogin.classList.remove("active");
        authTitle.innerText = "Create Account";
        authSubtitle.innerText = "Register to start chatting with others";
        authSubmitBtn.innerText = "Create Account";
    }
}

function showAuthError(msg) {
    if (authError) {
        authError.innerText = msg;
        authError.classList.remove("hidden");
    }
}

function clearAuthError() {
    if (authError) {
        authError.innerText = "";
        authError.classList.add("hidden");
    }
}

async function handleAuthSubmit(event) {
    event.preventDefault();
    clearAuthError();

    const username = authUsername.value.trim();
    const password = authPassword.value;

    if (!username || !password) {
        showAuthError("Please fill in all fields.");
        return;
    }

    const endpoint = currentMode === "login" ? "/api/login" : "/api/register";
    authSubmitBtn.disabled = true;
    authSubmitBtn.innerText = "Please wait...";

    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Authentication failed");
        }

        // Save Auth Session
        authToken = data.token;
        currentUsername = data.username;
        localStorage.setItem("chat_token", authToken);
        localStorage.setItem("chat_username", currentUsername);

        // Reset form
        authPassword.value = "";
        
        // Update App UI & Connect WebSocket
        setAuthenticatedState(true);
        connectWebSocket();
    } catch (err) {
        showAuthError(err.message);
    } finally {
        authSubmitBtn.disabled = false;
        authSubmitBtn.innerText = currentMode === "login" ? "Sign In" : "Create Account";
    }
}

function logout() {
    authToken = null;
    currentUsername = null;
    localStorage.removeItem("chat_token");
    localStorage.removeItem("chat_username");

    if (messages) {
        messages.innerHTML = "";
    }

    if (socket) {
        socket.close();
        socket = null;
    }
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }

    updateStatus("disconnected", "Disconnected");
    setAuthenticatedState(false);
}


function updateStatus(status, text) {
    if (!statusIndicator) return;
    statusIndicator.className = `status ${status}`;
    statusIndicator.innerText = text;
}

function connectWebSocket() {
    if (!authToken) {
        logout();
        return;
    }

    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        return;
    }

    updateStatus("connecting", "Connecting...");

    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${location.host}?token=${encodeURIComponent(authToken)}`;

    socket = new WebSocket(wsUrl);

    socket.onopen = () => {
        console.log("WebSocket connected cleanly");
        updateStatus("connected", "Connected");
        if (reconnectTimer) {
            clearTimeout(reconnectTimer);
            reconnectTimer = null;
        }
    };

    socket.onmessage = (event) => {
        const div = document.createElement("div");

        try {
            const data = JSON.parse(event.data);
            const isMe = data.username === currentUsername;

            div.className = `message ${isMe ? "sent" : "received"}`;

            const metaDiv = document.createElement("div");
            metaDiv.className = "message-meta";
            metaDiv.innerText = `${data.username} • ${data.timestamp || ""}`;

            const textDiv = document.createElement("div");
            textDiv.className = "message-text";
            textDiv.innerText = data.message;

            div.appendChild(metaDiv);
            div.appendChild(textDiv);
        } catch (e) {
            div.className = "message received";
            div.innerText = event.data;
        }

        messages.appendChild(div);
        messages.scrollTop = messages.scrollHeight;
    };

    socket.onclose = (event) => {
        console.log("WebSocket closed with code:", event.code, event.reason);
        
        // Code 4001 indicates invalid or missing authentication token
        if (event.code === 4001) {
            alert("Session expired or unauthorized. Please log in again.");
            logout();
            return;
        }

        updateStatus("disconnected", "Disconnected (reconnecting...)");
        if (authToken && !reconnectTimer) {
            reconnectTimer = setTimeout(connectWebSocket, 3000);
        }
    };

    socket.onerror = (err) => {
        console.error("WebSocket error:", err);
        socket.close();
    };
}

function sendMessage() {
    const text = messageInput.value.trim();
    if (!text) return;

    if (!socket || socket.readyState !== WebSocket.OPEN) {
        alert("Cannot send message: Not connected to server.");
        return;
    }

    const payload = {
        senderId: clientSenderId,
        username: currentUsername,
        message: text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    socket.send(JSON.stringify(payload));
    messageInput.value = "";
}

if (messageInput) {
    messageInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            sendMessage();
        }
    });
}

// Start application
init();