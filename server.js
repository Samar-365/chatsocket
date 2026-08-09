const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");
const url = require("url");

const app = express();
const server = http.createServer(app);

const wss = new WebSocket.Server({ server });

const JWT_SECRET = process.env.JWT_SECRET || "socketchat_super_secret_key_2026";
const USERS_FILE = path.join(__dirname, "users.json");

// Middleware
app.use(express.json());
app.use(express.static("public"));

// Persistent User DB Helper
function loadUsers() {
    if (!fs.existsSync(USERS_FILE)) {
        fs.writeFileSync(USERS_FILE, JSON.stringify({}));
        return {};
    }
    try {
        const data = fs.readFileSync(USERS_FILE, "utf8");
        return JSON.parse(data);
    } catch (e) {
        return {};
    }
}

function saveUsers(users) {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

// Authentication Endpoints

// POST /api/register
app.post("/api/register", async (req, res) => {
    try {
        const { username, password } = req.body || {};
        if (!username || !password) {
            return res.status(400).json({ error: "Username and password are required" });
        }

        const trimmedUser = username.trim();
        if (trimmedUser.length < 3) {
            return res.status(400).json({ error: "Username must be at least 3 characters long" });
        }
        if (password.length < 4) {
            return res.status(400).json({ error: "Password must be at least 4 characters long" });
        }

        const users = loadUsers();
        if (users[trimmedUser.toLowerCase()]) {
            return res.status(400).json({ error: "Username already taken" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        users[trimmedUser.toLowerCase()] = {
            username: trimmedUser,
            password: hashedPassword,
            createdAt: new Date().toISOString()
        };
        saveUsers(users);

        const token = jwt.sign({ username: trimmedUser }, JWT_SECRET, { expiresIn: "7d" });
        res.json({ token, username: trimmedUser });
    } catch (err) {
        console.error("Register error:", err);
        res.status(500).json({ error: "Internal server error" });
    }
});

// POST /api/login
app.post("/api/login", async (req, res) => {
    try {
        const { username, password } = req.body || {};
        if (!username || !password) {
            return res.status(400).json({ error: "Username and password are required" });
        }

        const users = loadUsers();
        const user = users[username.trim().toLowerCase()];
        if (!user) {
            return res.status(401).json({ error: "Invalid username or password" });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: "Invalid username or password" });
        }

        const token = jwt.sign({ username: user.username }, JWT_SECRET, { expiresIn: "7d" });
        res.json({ token, username: user.username });
    } catch (err) {
        console.error("Login error:", err);
        res.status(500).json({ error: "Internal server error" });
    }
});

// WebSocket Connection & Authentication
wss.on("connection", (ws, req) => {
    // Authenticate token passed via query parameter: ws://localhost:3000?token=XYZ
    const parsedUrl = url.parse(req.url, true);
    const token = parsedUrl.query ? parsedUrl.query.token : null;

    if (!token) {
        console.log("WebSocket rejected: No token provided");
        ws.close(4001, "Authentication token required");
        return;
    }

    let decoded;
    try {
        decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
        console.log("WebSocket rejected: Invalid token");
        ws.close(4001, "Invalid or expired token");
        return;
    }

    ws.user = { username: decoded.username };
    console.log(`Client connected: ${ws.user.username}`);

    ws.on("message", (rawMessage) => {
        try {
            const parsed = JSON.parse(rawMessage.toString());
            // Enforce authentic username from JWT payload
            const payload = {
                senderId: parsed.senderId,
                username: ws.user.username,
                message: parsed.message,
                timestamp: parsed.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            };

            console.log(`[Message from ${ws.user.username}]:`, payload.message);

            // Broadcast to all open clients
            wss.clients.forEach((client) => {
                if (client.readyState === WebSocket.OPEN) {
                    client.send(JSON.stringify(payload));
                }
            });
        } catch (e) {
            console.error("Failed to parse message:", e);
        }
    });

    ws.on("close", () => {
        console.log(`Client disconnected: ${ws.user ? ws.user.username : 'Unknown'}`);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});