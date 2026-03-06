# Troubleshooting

Real issues we encountered during setup and their fixes.

---

## Claude Code Hangs / Doesn't Authenticate

**Symptom:** Claude Code hangs when running inside Docker, waiting for authentication even after `claude login`.

**Root Cause:** OpenClaw sets `XDG_CONFIG_HOME=/home/node/.openclaw`. Claude Code looks for config at `$XDG_CONFIG_HOME/.claude/` which resolves to `/home/node/.openclaw/.claude/` instead of `/home/node/.claude/` where your credentials actually are.

**Fix:**
```bash
docker exec openclaw-openclaw-gateway-1 ln -sf /home/node/.claude /home/node/.openclaw/.claude
```

This symlink must be recreated if the container is rebuilt.

---

## Session Lock File Error

**Symptom:**
```
Error: session file locked (timeout 10000ms): pid=X /home/node/.openclaw/agents/main/sessions/<id>.jsonl.lock
```

**Fix:**
```bash
docker exec openclaw-openclaw-gateway-1 rm -f /home/node/.openclaw/agents/main/sessions/*.lock
docker restart openclaw-openclaw-gateway-1
```

---

## Permissions Denied on Volumes

**Symptom:** Container can't write to mounted volumes.

**Fix:**
```bash
chown -R 1000:1000 /root/.openclaw
chown -R 1000:1000 /root/.claude
chown -R 1000:1000 /root/.config/gh
```

---

## GitHub CLI Not Working in Docker

**Symptom:** `gh` commands fail inside Docker even after host login.

**Fix:** The volume mount shares the credential files, but you still need to login inside the container once:

```bash
docker exec -it openclaw-openclaw-gateway-1 bash
gh auth login
exit
```

After this, credentials will persist via volume mount.

---

## Claude Code Pro Not Working in Docker

**Symptom:** Pro features work on host but not in container.

**Fix:** You need to activate AIBlueprint in both environments:

```bash
# On host (already done)
npx aiblueprint-cli@latest claude-code pro activate YOUR_KEY

# Inside container (also needed)
docker exec -it openclaw-openclaw-gateway-1 bash
npx aiblueprint-cli@latest claude-code pro activate YOUR_KEY
npx aiblueprint-cli claude-code pro setup
exit
```

---

## Container Name Not Found

**Symptom:** `docker exec` fails with "container not found".

**Fix:** Check the actual container name:
```bash
docker ps --format '{{.Names}}' | grep openclaw
```

The name might be different depending on your folder name. Common names:
- `openclaw-openclaw-gateway-1`
- `openclaw_openclaw-gateway_1`

---

## Port Already in Use

**Symptom:** Docker can't bind to port 18789.

**Fix:**
```bash
# Check what's using the port
netstat -tulpn | grep 18789

# Change port in .env
sed -i 's/OPENCLAW_GATEWAY_PORT=18789/OPENCLAW_GATEWAY_PORT=18790/' /root/openclaw/.env
cd /root/openclaw && docker compose up -d
```

---

## Credentials Lost After Restart

**Symptom:** Need to login again after container restart.

**Cause:** Volume mounts not configured correctly.

**Fix:** Ensure docker-compose.yml has these volumes:
```yaml
volumes:
  - /root/.claude:/home/node/.claude
  - /root/.config/gh:/home/node/.config/gh
```

And the XDG symlink needs to be recreated after rebuild:
```bash
docker exec openclaw-openclaw-gateway-1 ln -sf /home/node/.claude /home/node/.openclaw/.claude
```

---

---

## Gmail Pub/Sub Issues

### "OAuth credentials not configured" / "missing client_id/client_secret"

**Fix:**
```bash
# Import credentials into gog
docker exec openclaw-openclaw-gateway-1 gog auth credentials set /home/node/.openclaw/gogcli/credentials.json

# Then authenticate
docker exec -it openclaw-openclaw-gateway-1 gog auth add your.email@gmail.com --manual --force-consent
```

---

### "address already in use" on port 8788

**Cause:** The gateway already runs gog gmail watch internally. Don't run a separate gmail-webhook container.

**Fix:** Remove any `openclaw-gmail-webhook` service from docker-compose.yml

---

### Push notifications not arriving

**Checklist:**
1. Tailscale funnel running: `tailscale funnel status`
2. Port 8788 exposed in docker-compose
3. gog bind set to `0.0.0.0` not `127.0.0.1`
4. Subscription endpoint correct: `gcloud pubsub subscriptions describe gog-gmail-watch-push`

**Fix gog bind:**
Edit `/root/.openclaw/openclaw.json`:
```json
"serve": {
  "bind": "0.0.0.0",
  "port": 8788,
  "path": "/gmail-pubsub"
}
```

---

### "ignoring stale push" messages

**Normal behavior.** These appear after restart when old notifications arrive. New emails will be processed correctly.

---

### Gmail API not enabled

**Symptom:** 403 accessNotConfigured error

**Fix:** Enable Gmail API at:
https://console.developers.google.com/apis/api/gmail.googleapis.com/overview?project=YOUR_PROJECT_ID

---

### gcloud not authenticated in container

**Fix:**
```bash
docker exec -it openclaw-openclaw-gateway-1 gcloud auth login --no-browser
# Follow prompts and paste redirect URL
```

---

### Tailscale funnel wrong port

**Symptom:** Funnel points to wrong port

**Fix:**
```bash
tailscale funnel off
tailscale funnel --bg 8788
tailscale funnel status
```

---

### Permission denied on openclaw.json

**Fix:**
```bash
chmod 644 /root/.openclaw/openclaw.json
chown -R 1000:1000 /root/.openclaw
docker compose restart openclaw-gateway
```

---

## Quick Diagnostic Commands

```bash
# Container status
docker ps -a --filter "name=openclaw"

# Container logs
docker logs openclaw-openclaw-gateway-1 --tail 100

# Check Claude works
docker exec openclaw-openclaw-gateway-1 claude --version

# Check GitHub works
docker exec openclaw-openclaw-gateway-1 gh auth status

# Check XDG symlink exists
docker exec openclaw-openclaw-gateway-1 ls -la /home/node/.openclaw/.claude

# Run OpenClaw doctor
docker exec openclaw-openclaw-gateway-1 openclaw doctor

# Gmail-specific diagnostics
docker exec openclaw-openclaw-gateway-1 gog gmail watch status --account your.email@gmail.com
docker exec openclaw-openclaw-gateway-1 ps aux | grep gog
docker logs openclaw-openclaw-gateway-1 2>&1 | grep -i gmail
tailscale funnel status
```
