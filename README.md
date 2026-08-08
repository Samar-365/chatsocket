# On the Same Wi-Fi Network (Easiest)
## Step 1: Find your host PC's Local IP Address
Open Command Prompt or PowerShell on your PC.
Run:
ipconfig
Look for IPv4 Address under your Wi-Fi or Ethernet adapter (e.g., 192.168.1.15 or 10.0.0.5).

## Step 2: Run your server
Ensure your server is running on your host PC:
node server.js

## Step 3: Open on your other device
Connect your phone or secondary device to the same Wi-Fi network.
Open Chrome/Safari/Edge on that device and go to:
http://<YOUR-LOCAL-IP>:3000
(Example: http://192.168.1.15:3000)
