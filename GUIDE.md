# ClawPro Setup Guide

Complete step-by-step guide based on the official OpenClaw Hetzner documentation + our additions.

## What This Guide Adds

The official Hetzner guide covers basic OpenClaw setup. This guide adds:

1. **Persistent GitHub + Claude credentials** - login once, works after restart
2. **XDG_CONFIG_HOME symlink fix** - makes Claude Code work inside the container
3. **AIBlueprint CLI Pro activation** - explained with both environments
4. **Useful aliases** - quick Docker access

---

## Prerequisites

- VPS with Ubuntu/Debian (Hetzner ~$5/month)
- SSH root access
- AIBlueprint premium key (for Claude Code Pro)

---

## Step 1: Install Docker

```bash
ssh root@YOUR_VPS_IP

apt-get update
apt-get install -y git curl ca-certificates
curl -fsSL https://get.docker.com | sh

# Verify
docker --version
docker compose version
```

---

## Step 2: Clone OpenClaw

```bash
cd /root
git clone https://github.com/openclaw/openclaw.git
cd openclaw
```

---

## Step 3: Create Persistent Directories

Standard OpenClaw directories:
```bash
mkdir -p /root/.openclaw
mkdir -p /root/.openclaw/workspace
```

**Our addition** - directories for credentials:
```bash
mkdir -p /root/.claude
mkdir -p /root/.config/gh
```

Set ownership for Docker container (uid 1000):
```bash
chown -R 1000:1000 /root/.openclaw
chown -R 1000:1000 /root/.claude
chown -R 1000:1000 /root/.config/gh
```

---

## Step 4: Configure .env

Create `/root/openclaw/.env`:

```bash
cat > /root/openclaw/.env << 'EOF'
OPENCLAW_IMAGE=openclaw:latest
OPENCLAW_GATEWAY_TOKEN=CHANGE_ME
OPENCLAW_GATEWAY_BIND=lan
OPENCLAW_GATEWAY_PORT=18789

OPENCLAW_CONFIG_DIR=/root/.openclaw
OPENCLAW_WORKSPACE_DIR=/root/.openclaw/workspace

GOG_KEYRING_PASSWORD=CHANGE_ME
XDG_CONFIG_HOME=/home/node/.openclaw
EOF
```

Generate secrets:
```bash
# Generate and replace CHANGE_ME values
echo "Gateway Token: $(openssl rand -hex 32)"
echo "Keyring Password: $(openssl rand -hex 32)"
```

---

## Step 5: Configure docker-compose.yml

The key difference from the official guide is the **additional volume mounts** for credentials:

```yaml
services:
  openclaw-gateway:
    image: ${OPENCLAW_IMAGE}
    build: .
    restart: unless-stopped
    env_file:
      - .env
    environment:
      - HOME=/home/node
      - NODE_ENV=production
      - TERM=xterm-256color
      - OPENCLAW_GATEWAY_BIND=${OPENCLAW_GATEWAY_BIND}
      - OPENCLAW_GATEWAY_PORT=${OPENCLAW_GATEWAY_PORT}
      - OPENCLAW_GATEWAY_TOKEN=${OPENCLAW_GATEWAY_TOKEN}
      - GOG_KEYRING_PASSWORD=${GOG_KEYRING_PASSWORD}
      - XDG_CONFIG_HOME=${XDG_CONFIG_HOME}
      - PATH=/home/linuxbrew/.linuxbrew/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
    volumes:
      # Standard OpenClaw volumes
      - ${OPENCLAW_CONFIG_DIR}:/home/node/.openclaw
      - ${OPENCLAW_WORKSPACE_DIR}:/home/node/.openclaw/workspace

      # OUR ADDITION: Credential volumes (persist across restarts)
      - /root/.claude:/home/node/.claude
      - /root/.config/gh:/home/node/.config/gh
    ports:
      - "127.0.0.1:${OPENCLAW_GATEWAY_PORT}:18789"
```

---

## Step 6: Build and Start

```bash
cd /root/openclaw
docker compose build
docker compose up -d
```

---

## Step 7: Install Tools on VPS Host

### GitHub CLI
```bash
curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg | dd of=/usr/share/keyrings/githubcli-archive-keyring.gpg 2>/dev/null
echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" | tee /etc/apt/sources.list.d/github-cli.list > /dev/null
apt update && apt install -y gh
```

### Node.js (for Claude Code)
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs
```

### Claude Code
```bash
npm install -g @anthropic-ai/claude-code
```

---

## Step 8: Authentication on VPS Host

### Login to GitHub CLI
```bash
gh auth login
# Follow prompts, choose HTTPS + browser/token
```

### Login to Claude Code
```bash
claude login
# Opens browser or provides auth link
```

---

## Step 9: AIBlueprint Pro Activation

**What these commands do:**

| Command | Description |
|---------|-------------|
| `npx aiblueprint-cli@latest claude-code pro activate <KEY>` | Activates your license with the AIBlueprint server |
| `npx aiblueprint-cli claude-code pro setup` | Configures Claude Code to use Pro features |

**Run on VPS host:**
```bash
npx aiblueprint-cli@latest claude-code pro activate YOUR_KEY_HERE
npx aiblueprint-cli claude-code pro setup
```

---

## Step 10: Authentication Inside Docker

The credentials are shared via volume mounts, but you need to also authenticate inside the container:

```bash
# Enter the container
docker exec -it openclaw-openclaw-gateway-1 bash

# Inside container - login to GitHub
gh auth login

# Inside container - login to Claude
claude login

# Inside container - activate Pro (IMPORTANT: also needed here)
npx aiblueprint-cli@latest claude-code pro activate YOUR_KEY_HERE
npx aiblueprint-cli claude-code pro setup

# Exit container
exit
```

---

## Step 11: Critical Fix - XDG_CONFIG_HOME Symlink

**The Problem:**
OpenClaw sets `XDG_CONFIG_HOME=/home/node/.openclaw`. Claude Code then looks for its config at `$XDG_CONFIG_HOME/.claude/` instead of `/home/node/.claude/`.

Without this fix, Claude Code hangs waiting for authentication even after you've logged in.

**The Fix:**
```bash
docker exec openclaw-openclaw-gateway-1 ln -sf /home/node/.claude /home/node/.openclaw/.claude
```

This creates a symlink so Claude Code finds its config regardless of XDG_CONFIG_HOME.

---

## Step 12: Add Useful Aliases

Add to `/root/.bashrc`:

```bash
cat >> /root/.bashrc << 'EOF'

# OpenClaw aliases
alias oc='docker exec -it openclaw-openclaw-gateway-1'
alias ocbash='docker exec -it openclaw-openclaw-gateway-1 bash'
alias oclogs='docker logs -f openclaw-openclaw-gateway-1'
alias ocrestart='docker restart openclaw-openclaw-gateway-1'
alias ocstop='docker stop openclaw-openclaw-gateway-1'
alias ocstart='docker start openclaw-openclaw-gateway-1'

# Quick Claude in container
alias oclaude='docker exec -it openclaw-openclaw-gateway-1 claude'
EOF

# Reload
source /root/.bashrc
```

Usage:
```bash
ocbash          # Enter container shell
oc gh status    # Run command in container
oclaude         # Run Claude Code in container
oclogs          # Follow container logs
ocrestart       # Restart container
```

---

## Step 13: Verify Everything Works

```bash
# Check container is running
docker compose ps

# Check Claude Code inside container
docker exec openclaw-openclaw-gateway-1 claude --version

# Check GitHub CLI inside container
docker exec openclaw-openclaw-gateway-1 gh auth status

# Test Claude Code works (should not hang)
docker exec -it openclaw-openclaw-gateway-1 claude -p "Say hello"
```

---

## Access via SSH Tunnel

From your laptop:
```bash
ssh -L 18789:127.0.0.1:18789 root@YOUR_VPS_IP
```

Then open: http://localhost:18789

---

## Summary of Our Additions

| What | Why |
|------|-----|
| Volume `/root/.claude:/home/node/.claude` | Claude credentials persist across restarts |
| Volume `/root/.config/gh:/home/node/.config/gh` | GitHub credentials persist across restarts |
| Symlink `/home/node/.openclaw/.claude` | Fixes XDG_CONFIG_HOME issue for Claude |
| AIBlueprint activation in both environments | Pro features work everywhere |
| Bash aliases | Quick container access |
