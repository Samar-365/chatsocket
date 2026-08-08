const socket = new WebSocket("ws://localhost:3000");

const messages = document.getElementById("messages");

socket.onopen = () => {
    console.log("Connected");
};

socket.onmessage = (event) => {

    const div = document.createElement("div");

    div.className = "message";

    div.innerText = event.data;

    messages.appendChild(div);

    messages.scrollTop = messages.scrollHeight;
};

function sendMessage() {
    const input = document.getElementById("messageInput");
    const text = input.value.trim();

    if (!text) return;

    socket.send(text);

    input.value = "";
}

const messageInput = document.getElementById("messageInput");
messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        sendMessage();
    }
});