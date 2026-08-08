const messages = document.getElementById("messages");
const messageInput = document.getElementById("messageInput");
const usernameDisplay = document.getElementById("usernameDisplay");
const statusIndicator = document.getElementById("statusIndicator");

// Unique ID for this client session to distinguish own messages
const clientSenderId = Math.random().toString(36).substring(2, 9);

let username = localStorage.getItem("chat_username");
if (!username) {
    username = "User_" + Math.floor(1000 + Math.random() * 9000);
    localStorage.setItem("chat_username", username);
}
if (usernameDisplay) {
    usernameDisplay.innerText = username;
}

function changeUsername() {
    const newName = prompt("Enter new username:", username);
    if (newName && newName.trim()) {
        username = newName.trim();
        localStorage.setItem("chat_username", username);
        if (usernameDisplay) {
            usernameDisplay.innerText = username;
        }
    }
}

let socket;
let reconnectTimer = null;

function updateStatus(status, text) {
    if (!statusIndicator) return;
    statusIndicator.className = `status ${status}`;
    statusIndicator.innerText = text;
}

function connectWebSocket() {
    updateStatus("connecting", "Connecting...");
    socket = new WebSocket("ws://localhost:3000");

    socket.onopen = () => {
        console.log("Connected");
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
            const isMe = data.senderId === clientSenderId;

            div.className = `message ${isMe ? "sent" : "received"}`;

            const metaDiv = document.createElement("div");
            metaDiv.className = "message-meta";
            metaDiv.innerText = `${data.username || "Anonymous"} • ${data.timestamp || ""}`;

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

    socket.onclose = () => {
        console.log("Disconnected");
        updateStatus("disconnected", "Disconnected (reconnecting...)");
        if (!reconnectTimer) {
            reconnectTimer = setTimeout(connectWebSocket, 3000);
        }
    };

    socket.onerror = (err) => {
        console.error("WebSocket error:", err);
        socket.close();
    };
}

connectWebSocket();

function sendMessage() {
    const text = messageInput.value.trim();
    if (!text) return;

    if (!socket || socket.readyState !== WebSocket.OPEN) {
        alert("Cannot send message: Not connected to server.");
        return;
    }

    const payload = {
        senderId: clientSenderId,
        username: username,
        message: text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    socket.send(JSON.stringify(payload));
    messageInput.value = "";
}

messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        sendMessage();
    }
});