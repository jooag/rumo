#!/usr/bin/env bash
# One-time VPS setup for Rumo (Debian 12/13, run as root). Idempotent: safe to re-run.
#
#   curl -fsSL https://raw.githubusercontent.com/jooag/rumo/main/scripts/vps-setup.sh \
#     | sudo bash -s -- '<CI WireGuard public key>' '<deploy SSH public key>'
#
# What it does:
#   1. installs Docker Engine + compose plugin (official Docker apt repo)
#   2. creates the `deploy` user (docker group); its SSH key is accepted only
#      from the CI's WireGuard address 10.10.0.4
#   3. adds the CI runner as a WireGuard peer (10.10.0.4/32)
#   4. clones the repo to /opt/rumo and writes /opt/rumo/.env with generated secrets
#   5. adds the rumo.josephik.com block to the host Caddyfile (validated, then reloaded)
#   6. installs a nightly Postgres backup as a systemd timer (7-day retention;
#      logs: journalctl -u rumo-backup; run now: systemctl start rumo-backup)
# It does NOT start the app: run the first deploy afterwards (printed at the end).
set -euo pipefail

CI_WG_PUBKEY="${1:?usage: vps-setup.sh <ci-wireguard-pubkey> '<deploy-ssh-pubkey>'}"
DEPLOY_SSH_PUBKEY="${2:?usage: vps-setup.sh <ci-wireguard-pubkey> '<deploy-ssh-pubkey>'}"
REPO_URL="https://github.com/jooag/rumo.git"
APP_DIR="/opt/rumo"
DOMAIN="rumo.josephik.com"
CI_WG_IP="10.10.0.4"
CADDYFILE="/etc/caddy/Caddyfile"

[[ $EUID -eq 0 ]] || { echo "run as root (sudo)"; exit 1; }
step() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }

# ── 1. Docker Engine ─────────────────────────────────────────────────────────
step "Docker Engine"
if ! command -v docker >/dev/null 2>&1; then
  apt-get update -qq
  apt-get install -y -qq ca-certificates curl git >/dev/null
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  # shellcheck disable=SC1091
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    >/etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null
fi
systemctl enable --now docker >/dev/null
docker --version && docker compose version

# ── 2. deploy user ───────────────────────────────────────────────────────────
step "deploy user"
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
AUTH_LINE="from=\"${CI_WG_IP}\",no-agent-forwarding,no-port-forwarding,no-X11-forwarding,no-pty ${DEPLOY_SSH_PUBKEY}"
AUTH_FILE=/home/deploy/.ssh/authorized_keys
touch "$AUTH_FILE"
grep -qF "$DEPLOY_SSH_PUBKEY" "$AUTH_FILE" || echo "$AUTH_LINE" >>"$AUTH_FILE"
chown deploy:deploy "$AUTH_FILE" && chmod 600 "$AUTH_FILE"
echo "authorized key restricted to ${CI_WG_IP}"

# ── 3. WireGuard peer for the CI runner ──────────────────────────────────────
step "WireGuard peer for CI (${CI_WG_IP})"
wg set wg0 peer "$CI_WG_PUBKEY" allowed-ips "${CI_WG_IP}/32"
if ! grep -qF "$CI_WG_PUBKEY" /etc/wireguard/wg0.conf; then
  cat >>/etc/wireguard/wg0.conf <<EOF

[Peer]
# github-actions deploy runner
PublicKey = ${CI_WG_PUBKEY}
AllowedIPs = ${CI_WG_IP}/32
EOF
fi
wg show wg0 | grep -A1 "$CI_WG_PUBKEY"

# ── 4. app checkout + .env ───────────────────────────────────────────────────
step "app checkout at ${APP_DIR}"
install -d -o deploy -g deploy "$APP_DIR"
if [[ ! -d "$APP_DIR/.git" ]]; then
  sudo -u deploy git clone --quiet "$REPO_URL" "$APP_DIR"
else
  sudo -u deploy git -C "$APP_DIR" fetch --quiet origin
fi
if [[ ! -f "$APP_DIR/.env" ]]; then
  gen() { openssl rand -base64 "$1" | tr -d '/+=\n' | head -c "$2"; }
  sed -e "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(gen 48 40)|" \
      -e "s|^BETTER_AUTH_SECRET=.*|BETTER_AUTH_SECRET=$(gen 64 64)|" \
      -e "s|^SEED_PASSWORD=.*|SEED_PASSWORD=$(gen 24 16)|" \
      "$APP_DIR/.env.production.example" >"$APP_DIR/.env"
  chown deploy:deploy "$APP_DIR/.env" && chmod 600 "$APP_DIR/.env"
  echo "wrote $APP_DIR/.env with generated secrets (GOOGLE_GENERATIVE_AI_API_KEY still empty)"
else
  echo "$APP_DIR/.env already exists — left untouched"
fi

# ── 5. Caddy ─────────────────────────────────────────────────────────────────
step "Caddy block for ${DOMAIN}"
CADDY_BACKUP=""
if ! grep -q "^${DOMAIN} {" "$CADDYFILE"; then
  CADDY_BACKUP="${CADDYFILE}.bak.$(date +%Y%m%d%H%M%S)"
  cp "$CADDYFILE" "$CADDY_BACKUP"
  cat >>"$CADDYFILE" <<EOF

# Rumo (course platform): Next.js app in Docker, published on 127.0.0.1:3000
${DOMAIN} {
    tls /etc/caddy/certs/origin.pem /etc/caddy/certs/origin.key
    encode zstd gzip
    header -Server

    reverse_proxy 127.0.0.1:3000 {
        header_up X-Real-IP {client_ip}
        flush_interval -1
    }

    log {
        output file /var/log/caddy/rumo-access.log {
            roll_size 50mb
            roll_keep 7
            roll_keep_for 168h
        }
        format json
    }
}
EOF
fi
# Caddy runs as user `caddy`: create its new log file up front. `caddy validate`
# runs as root here, so it cannot catch a log file the service can't open.
[[ -e /var/log/caddy/rumo-access.log ]] || install -o caddy -g caddy -m 640 /dev/null /var/log/caddy/rumo-access.log
chown caddy:caddy /var/log/caddy/rumo-access.log
caddy validate --config "$CADDYFILE" --adapter caddyfile >/dev/null 2>&1
# `systemctl reload caddy` goes through Caddy's admin API, which this host
# disables (`admin off` in the global block): use a restart in that case.
if grep -qE '^\s*admin\s+off' "$CADDYFILE"; then
  systemctl restart caddy
else
  systemctl reload caddy
fi
sleep 2
if ! systemctl is-active --quiet caddy; then
  echo "Caddy did NOT come back up:"; journalctl -u caddy -n 15 --no-pager || true
  if [[ -n "$CADDY_BACKUP" ]]; then
    echo "restoring the previous Caddyfile so the other sites stay online"
    cp "$CADDY_BACKUP" "$CADDYFILE"
    systemctl reset-failed caddy || true
    systemctl restart caddy
  fi
  exit 1
fi
echo "Caddy validated and running"

# ── 6. nightly backup ────────────────────────────────────────────────────────
step "nightly Postgres backup"
install -d -m 700 /var/backups/rumo
rm -f /etc/cron.daily/rumo-backup   # replaced by the systemd timer below
cat >/usr/local/sbin/rumo-backup <<'EOF'
#!/usr/bin/env bash
# Dump the Rumo database; keep 7 days. pipefail: a failed pg_dump fails the unit
# instead of leaving a truncated .gz behind (written to .tmp, renamed on success).
set -euo pipefail
cd /opt/rumo
out="/var/backups/rumo/rumo-$(date +%F).sql.gz"
docker compose -f compose.prod.yaml exec -T db pg_dump -U rumo rumo | gzip >"$out.tmp"
mv "$out.tmp" "$out"
find /var/backups/rumo -name 'rumo-*.sql.gz' -mtime +7 -delete
echo "backup ok: $out ($(du -h "$out" | cut -f1))"
EOF
chmod 750 /usr/local/sbin/rumo-backup
cat >/etc/systemd/system/rumo-backup.service <<'EOF'
[Unit]
Description=Rumo Postgres backup
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/rumo-backup
EOF
cat >/etc/systemd/system/rumo-backup.timer <<'EOF'
[Unit]
Description=Nightly Rumo Postgres backup

[Timer]
OnCalendar=*-*-* 03:30:00
RandomizedDelaySec=15m
# Run a missed backup at the next boot if the VPS was down at 03:30.
Persistent=true

[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload
systemctl enable --now rumo-backup.timer >/dev/null
systemctl list-timers rumo-backup.timer --no-pager | head -3

step "done — next steps"
cat <<EOF
1. Put the Gemini key in the env file:
     sudo -u deploy nano ${APP_DIR}/.env      # GOOGLE_GENERATIVE_AI_API_KEY=...
2. First deploy + demo data (the seed WIPES app tables: run it only once):
     sudo -u deploy ${APP_DIR}/scripts/deploy.sh origin/main
     cd ${APP_DIR} && sudo -u deploy docker compose -f compose.prod.yaml --profile tools run --rm seed
3. Demo password for the seeded accounts:
     sudo grep SEED_PASSWORD ${APP_DIR}/.env
4. Check: https://${DOMAIN}
EOF
