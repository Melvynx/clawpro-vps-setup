# ClawPro VPS Setup

One-command setup for OpenClaw on a fresh VPS.

## Quick Start

```bash
curl -fsSL https://gist.githubusercontent.com/Melvynx/a28a6000838d4051f994c58ad5777e45/raw/setup.sh | bash
```

## What it does

| Step | Description |
|------|-------------|
| 1 | Install Docker |
| 2 | Install GitHub CLI |
| 3 | Install Node.js 20 |
| 4 | Install Claude Code |
| 5 | Clone OpenClaw + create config |
| 6 | Build and start Docker container |
| 7 | Create symlinks + aliases |

## Aliases

After setup, run `source ~/.bashrc` to load:

| Alias | Description |
|-------|-------------|
| `oc-docker` | Enter the container shell |
| `oc <cmd>` | Run command in container |
| `oc-logs` | View container logs |
| `oc-restart` | Restart container |
| `oc-stop` | Stop container |
| `oc-start` | Start container |
| `oc-claude` | Run Claude in container |

## After Setup

1. **Authenticate on host:**
   ```bash
   gh auth login
   claude login
   ```

2. **Authenticate in container:**
   ```bash
   oc-docker
   gh auth login
   claude login
   exit
   ```

3. **Access from laptop:**
   ```bash
   ssh -L 18789:127.0.0.1:18789 root@YOUR_VPS_IP
   ```
   Then open: http://localhost:18789

## Pro Setup (optional)

After base setup, install premium configs:

```bash
npx aiblueprint-cli@latest openclaw pro activate YOUR_KEY
npx aiblueprint-cli@latest openclaw pro setup
```

## Files Created

| Path | Description |
|------|-------------|
| `/root/openclaw/` | OpenClaw repo |
| `/root/openclaw/.env` | Environment config |
| `/root/openclaw/docker-compose.yml` | Docker config |
| `/root/.openclaw/` | Mounted config dir |
| `/root/.claude/` | Claude credentials (shared) |
| `/root/.config/gh/` | GitHub credentials (shared) |
