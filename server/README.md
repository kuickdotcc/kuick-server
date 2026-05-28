# Kuick License Server

Backend server for HWID binding + Discord bot for staff to manage licenses.

## Setup

### 1. Discord Bot Setup

1. Go to https://discord.com/developers/applications
2. Create a new application → Bot → Copy the token
3. Under OAuth2 → URL Generator:
   - Scopes: `bot`, `applications.commands`
   - Bot Permissions: `Send Messages`, `Use Slash Commands`
4. Use the generated URL to invite the bot to your server
5. Copy your server's **Role ID** (right-click role → Copy ID, enable Developer Mode in Discord settings)

### 2. Deploy to Replit (Free)

1. Go to https://replit.com and create an account
2. Create a new Repl → Node.js template
3. Upload all files from the `server/` folder, or paste them in
4. Go to **Secrets** (lock icon in sidebar) and add:

| Key | Value |
|-----|-------|
| `DISCORD_TOKEN` | Your bot token |
| `DISCORD_CLIENT_ID` | Your bot's application ID |
| `STAFF_ROLE_ID` | Your staff role ID |
| `API_SECRET` | A random string you make up |
| `PORT` | `3000` |

5. Click **Run** — the server will start
6. Copy the Repl URL (e.g., `https://your-name kuick-license-server.your-username.repl.co`)

### 3. Register Discord Commands

Run locally (one-time):
```bash
cd server
cp .env.example .env
# Fill in your values in .env
npm install
node deploy-commands.js
```

### 4. Update C++ App

In `main/main.cpp`, update these lines:
```cpp
std::string lg_backend_url = "https://your-name-kuick-license-server.your-username.repl.co";
std::string lg_api_secret = "the_secret_you_set_in_secrets";
```

### 5. Discord Bot Commands

| Command | Permission | Description |
|---------|-----------|-------------|
| `/resethwid <license_key>` | Staff role | Reset HWID binding so license can be used on a new machine |
| `/lookup <license_key>` | Staff role | View current HWID binding for a license |

## How It Works

1. User enters license key in the app
2. App validates the key against LicenseGate API
3. If valid, app checks backend for HWID binding
   - No binding → binds to current machine, allows access
   - Binding exists + HWID matches → allows access
   - Binding exists + HWID mismatch → "License already bound to another machine"
4. Staff can reset bindings via Discord bot

## API Endpoints

All endpoints require `X-Api-Secret` header.

| Method | Endpoint | Body | Description |
|--------|----------|------|-------------|
| POST | `/api/check` | `{license_key, hwid}` | Check if license is bound to HWID |
| POST | `/api/bind` | `{license_key, hwid}` | Bind license to HWID |
| POST | `/api/reset` | `{license_key}` | Reset HWID binding |
| GET | `/api/lookup/:license_key` | — | Look up binding info |

## Files

| File | Purpose |
|------|---------|
| `index.js` | Express server + Discord bot |
| `deploy-commands.js` | Register slash commands |
| `.env.example` | Environment variable template |
| `licenses.db` | SQLite database (auto-created) |
