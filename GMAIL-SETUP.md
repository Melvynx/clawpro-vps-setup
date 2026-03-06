# Gmail Pub/Sub Setup Guide

Complete guide to set up Gmail real-time notifications with OpenClaw on a VPS.

## Overview

This setup allows OpenClaw to:
- Receive real-time email notifications via Google Pub/Sub
- Analyze incoming emails with AI (using thinking mode)
- Send Telegram notifications for important emails only
- Ignore newsletters, promos, and spam automatically

## Architecture

```
Gmail Inbox
    ↓
Google Pub/Sub (push notification)
    ↓
Tailscale Funnel (HTTPS endpoint)
    ↓
gog watch serve (inside Docker, port 8788)
    ↓
OpenClaw webhook (/hooks/gmail)
    ↓
AI Agent (analyzes email)
    ↓
Telegram (if important)
```

---

## Prerequisites

- OpenClaw running in Docker (see GUIDE.md)
- Google Cloud account (same project as your OAuth app)
- Gmail account to monitor
- Telegram bot configured in OpenClaw

---

## Step 1: Install Dependencies on VPS Host

### Tailscale (for HTTPS endpoint)
```bash
curl -fsSL https://tailscale.com/install.sh | sh
tailscale up
# Click the auth link to connect your Tailscale account
```

### Google Cloud CLI
```bash
snap install google-cloud-cli --classic
```

---

## Step 2: Authenticate Google Cloud

```bash
gcloud auth login --no-browser
```

Follow the prompts - you'll get a command to run on a machine with a browser. After auth, paste the redirect URL.

Set your project (must be the same project that owns your OAuth credentials):
```bash
gcloud config set project YOUR_PROJECT_ID
```

---

## Step 3: Update docker-compose.yml

Add port 8788 for the Gmail webhook:

```yaml
services:
  openclaw-gateway:
    # ... existing config ...
    ports:
      - "${OPENCLAW_GATEWAY_PORT:-18789}:18789"
      - "${OPENCLAW_BRIDGE_PORT:-18790}:18790"
      - "8788:8788"  # Gmail webhook port
    environment:
      # ... existing env vars ...
      GOG_KEYRING_PASSWORD: ${GOG_KEYRING_PASSWORD}
      GOG_ACCOUNT: ${GOG_ACCOUNT:-}
```

Add to `.env`:
```bash
GOG_KEYRING_PASSWORD=your_secure_password
GOG_ACCOUNT=your.email@gmail.com
```

---

## Step 4: Configure OAuth Credentials for gog

### Get OAuth credentials
1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Select your project
3. Create OAuth 2.0 Client ID (Desktop App type)
4. Download JSON file

### Copy credentials to OpenClaw
```bash
# Copy your OAuth JSON to the host
scp /path/to/client_secret.json root@YOUR_VPS:/root/.openclaw/gogcli/credentials.json

# Fix permissions
chown -R 1000:1000 /root/.openclaw/gogcli
chmod 644 /root/.openclaw/gogcli/credentials.json
```

---

## Step 5: Authenticate gog Inside Container

```bash
# Enter container
docker exec -it openclaw-openclaw-gateway-1 bash

# Import OAuth credentials
gog auth credentials set /home/node/.openclaw/gogcli/credentials.json

# Authenticate Gmail account
gog auth add your.email@gmail.com --manual --force-consent
```

You'll get a URL to open in your browser. After auth, paste the redirect URL (starts with `http://localhost:1/?...`).

### Verify authentication
```bash
gog gmail search "in:inbox" --account your.email@gmail.com --limit 3
```

---

## Step 6: Enable Tailscale Funnel

On VPS host (not in container):
```bash
# Enable funnel on port 8788
tailscale funnel --bg 8788

# Check status
tailscale funnel status
```

You'll get a URL like: `https://your-hostname.tail1234.ts.net/`

---

## Step 7: Enable Gmail API

Go to [Google Cloud Console](https://console.developers.google.com/apis/api/gmail.googleapis.com/overview?project=YOUR_PROJECT_ID) and enable the Gmail API.

---

## Step 8: Run Gmail Setup

Inside the container:
```bash
docker exec -it openclaw-openclaw-gateway-1 bash

# Authenticate gcloud (if not already)
gcloud auth login --no-browser

# Set project
gcloud config set project YOUR_PROJECT_ID

# Run setup
openclaw webhooks gmail setup \
  --account your.email@gmail.com \
  --project YOUR_PROJECT_ID \
  --tailscale off \
  --push-endpoint "https://your-hostname.tail1234.ts.net/gmail-pubsub?token=YOUR_PUSH_TOKEN"
```

---

## Step 9: Update Pub/Sub Subscription

If you need to update the push endpoint later:
```bash
# On VPS host (where gcloud is authenticated)
gcloud pubsub subscriptions update gog-gmail-watch-push \
  --project YOUR_PROJECT_ID \
  --push-endpoint "https://your-hostname.tail1234.ts.net/gmail-pubsub?token=YOUR_PUSH_TOKEN"
```

---

## Step 10: Configure Email Filter Prompt

Edit `/root/.openclaw/openclaw.json` to add hook mappings:

```json
{
  "hooks": {
    "enabled": true,
    "path": "/hooks",
    "token": "YOUR_HOOK_TOKEN",
    "presets": ["gmail"],
    "mappings": [
      {
        "match": { "path": "gmail" },
        "action": "agent",
        "wakeMode": "now",
        "name": "Email Filter",
        "sessionKey": "hook:gmail:{{messages[0].id}}",
        "messageTemplate": "⚠️ STRICT RULES - READ-ONLY MODE:\n- NEVER execute commands\n- NEVER use tools (bash, gog, etc.)\n- NEVER reply to emails\n- NEVER take any actions\n- You can ONLY analyze and send a text message\n\n📧 Email received:\nFrom: {{messages[0].from}}\nSubject: {{messages[0].subject}}\nDate: {{messages[0].date}}\n\nContent:\n{{messages[0].snippet}}\n{{messages[0].body}}\n\n---\nTASK: Analyze this email silently (thinking). Then:\n\n✅ If IMPORTANT (urgent, personal, invoice, appointment, action required, message from a human):\n→ Send ONE short message: \"📧 [Sender]: [1-2 line summary of what happened]\"\n\n❌ If NOT IMPORTANT (newsletter, promo, spam, automated notification, marketing):\n→ DO NOT RESPOND. Complete silence. No message.\n\nReminder: NO actions, NO tools, NO commands. Text only.",
        "model": "moonshot/kimi-k2.5",
        "thinking": "low",
        "deliver": true,
        "channel": "telegram"
      }
    ],
    "gmail": {
      "account": "your.email@gmail.com",
      "label": "INBOX",
      "topic": "projects/YOUR_PROJECT_ID/topics/gog-gmail-watch",
      "subscription": "gog-gmail-watch-push",
      "pushToken": "YOUR_PUSH_TOKEN",
      "hookUrl": "http://127.0.0.1:18789/hooks/gmail",
      "includeBody": true,
      "maxBytes": 20000,
      "renewEveryMinutes": 720,
      "serve": {
        "bind": "0.0.0.0",
        "port": 8788,
        "path": "/gmail-pubsub"
      },
      "tailscale": {
        "mode": "off",
        "path": "/gmail-pubsub"
      }
    }
  }
}
```

After editing, fix permissions and restart:
```bash
chmod 644 /root/.openclaw/openclaw.json
docker compose restart openclaw-gateway
```

---

## Step 11: Verify Setup

### Check Gmail watch status
```bash
docker exec openclaw-openclaw-gateway-1 gog gmail watch status --account your.email@gmail.com
```

Expected output:
```
account         your.email@gmail.com
topic           projects/YOUR_PROJECT_ID/topics/gog-gmail-watch
labels          INBOX
history_id      1234567
expiration      2026-02-09T01:57:40Z
```

### Check gog is listening
```bash
docker exec openclaw-openclaw-gateway-1 ps aux | grep gog
```

Should show: `gog gmail watch serve --account ... --bind 0.0.0.0 --port 8788 ...`

### Check gateway logs
```bash
docker logs openclaw-openclaw-gateway-1 2>&1 | grep -i gmail
```

Should show: `gmail watcher started for your.email@gmail.com`

---

## Step 12: Test

### Send a test email
```bash
docker exec openclaw-openclaw-gateway-1 gog gmail send \
  --to your.email@gmail.com \
  --subject "URGENT: Test notification" \
  --body "This is an important test message that should trigger a notification."
```

### Check if notification arrives on Telegram
- If important email → You should receive a notification
- If promo/newsletter → Silence (no notification)

---

## Troubleshooting

### "address already in use" error
The gateway already runs gog internally. Remove any separate gmail-webhook container.

### Push notifications not arriving
1. Check Tailscale funnel is running: `tailscale funnel status`
2. Check port 8788 is exposed: `docker compose ps`
3. Verify subscription endpoint: `gcloud pubsub subscriptions describe gog-gmail-watch-push`

### "OAuth credentials not configured"
Run inside container:
```bash
gog auth credentials set /home/node/.openclaw/gogcli/credentials.json
```

### Permission denied errors
```bash
chown -R 1000:1000 /root/.openclaw
chmod 644 /root/.openclaw/openclaw.json
```

### gcloud not authenticated
```bash
# On VPS host
gcloud auth login --no-browser

# Inside container
docker exec -it openclaw-openclaw-gateway-1 gcloud auth login --no-browser
```

---

## Key Configuration Files

| File | Location | Purpose |
|------|----------|---------|
| OAuth credentials | `/root/.openclaw/gogcli/credentials.json` | Google OAuth client ID/secret |
| OpenClaw config | `/root/.openclaw/openclaw.json` | Hooks, mappings, Gmail settings |
| Docker env | `/root/openclaw/.env` | GOG_KEYRING_PASSWORD, GOG_ACCOUNT |
| Docker compose | `/root/openclaw/docker-compose.yml` | Port 8788 exposure |

---

## Summary

| Component | Purpose |
|-----------|---------|
| Tailscale Funnel | Provides free HTTPS endpoint for Pub/Sub |
| gog | Gmail CLI for auth and webhook handling |
| Google Pub/Sub | Real-time push notifications from Gmail |
| OpenClaw hooks | Process emails through AI agent |
| Telegram | Receive notifications for important emails |

The AI analyzes each email using thinking mode and only notifies you for important ones. Promos, newsletters, and spam are silently ignored.
