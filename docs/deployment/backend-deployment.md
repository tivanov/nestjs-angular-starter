# Backend Deployment on Ubuntu 26.04

**Last updated:** 2027-01-02

Deploys the NestJS API to one server: MongoDB, Node, PM2 and nginx with SSL, optionally behind
Cloudflare.

Replace these placeholders as you go:

| Placeholder    | Meaning                     | Example                |
| -------------- | --------------------------- | ---------------------- |
| `<user>`       | Non-root user on the server | `deploy`               |
| `<server>`     | Server IP or SSH host name  | `myapp-prod`           |
| `<api-domain>` | Public host name of the API | `api.example.com`      |
| `<project>`    | Project name                | `nest-angular-starter` |
| `<owner>`      | GitHub user or organization |                        |

The API port is `8200` (`app.port` in `backend/config/<environment>.ts`).

### Upgrading to browser and OS matching

Expect a one-time sign-out when existing sessions next try to refresh. Their
stored browser value is the full user agent or `XX`, which no longer matches
the new format. Access tokens remain valid until they expire. Users can sign
in again immediately. No database migration or manual cleanup is needed.

## 1. Server prep

### Enable unattended upgrades for kernels with reboot

Create /etc/apt/apt.conf.d/52unattended-upgrades-local:

```bash
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:00";
```

### Install fail2ban

```bash
sudo apt install fail2ban
```

### Non-root user

On the server, as root:

```bash
adduser <user>
usermod -aG sudo <user>
```

### Copy your SSH key

From your machine:

```bash
ssh-copy-id <user>@<server>
```

### Configure UFW

```bash
sudo ufw allow ssh
sudo ufw enable
```

Do not open the API port. All requests go through nginx.

### Secure SSH

Before disabling password authentication, make sure that logging in with your key works.

```bash
sudo nano /etc/ssh/sshd_config
```

Set:

```
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
UsePAM no
```

Files in `/etc/ssh/sshd_config.d/` override these settings, and some providers put
`PasswordAuthentication yes` there. Check them, then restart SSH:

```bash
sudo systemctl restart ssh
```

## 2. Install MongoDB

```bash
sudo apt-get install gnupg curl
```

```bash
curl -fsSL https://pgp.mongodb.com/server-9.asc | \
  sudo gpg -o /usr/share/keyrings/mongodb-server-9.gpg --dearmor
```

```bash
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-9.gpg ] https://repo.mongodb.org/apt/ubuntu resolute/mongodb-org/9.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-9.0.list
```

```bash
sudo apt-get update && sudo apt-get install -y mongodb-org
```

Prevent unintended updates:

```bash
sudo apt-mark hold mongodb-org mongodb-org-database mongodb-org-server mongodb-org-mongos mongodb-org-tools mongodb-mongosh
```

Start it, now and on boot:

```bash
sudo systemctl enable --now mongod
```

```bash
sudo systemctl status mongod
```

If it doesn't start, check `/var/log/mongodb/mongod.log`.

### Replica set (required)

The API uses transactions, which need a replica set. One node is enough. See also
[MongoDB replica set](../mongodb-replica-set.md).

```bash
sudo nano /etc/mongod.conf
```

Add:

```yaml
replication:
  replSetName: rs0
```

Restart, then initiate the set once:

```bash
sudo systemctl restart mongod
```

```bash
mongosh --eval 'rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "localhost:27017" }] })'
```

The connection string in `backend/config/<environment>.ts` must contain `replicaSet=rs0`.

### Authentication (optional)

By default MongoDB listens only on the loopback address and needs no password. If you enable
authorization, create an admin user first. A replica set then also needs a key file:

```bash
openssl rand -base64 756 | sudo tee /etc/mongod.keyfile > /dev/null
sudo chown mongodb:mongodb /etc/mongod.keyfile
sudo chmod 400 /etc/mongod.keyfile
```

```yaml
security:
  authorization: enabled
  keyFile: /etc/mongod.keyfile
```

Restart `mongod`, put the user and password in `mongoUri` (with `authSource=admin`), and add
`-u <admin user> -p --authenticationDatabase admin` to `mongosh` commands.

## 3. Install Node

Install nvm:

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash
```

Open a new shell, then install Node (the project needs 24 or later):

```bash
nvm install 26
```

## 4. Set up PM2

```bash
npm install pm2@latest -g
```

Run on startup:

```bash
pm2 startup systemd
```

The last line of the output is a command to run with `sudo`. Run it.

### Upgrade Node.js with nvm on an existing production server

Run as the PM2 user. Expect a brief restart.

```bash
pm2 list
pm2 save
nvm install 26
nvm use 26
nvm alias default 26
npm install -g pm2@latest
pm2 update
```

Run these one at a time. Execute any printed `sudo` command before continuing.

```bash
pm2 unstartup
pm2 startup systemd
pm2 list
```

If the list is empty, run `pm2 resurrect`. If the API is still missing, run
`cd ~/<project> && pm2 start ecosystem.config.cjs --env production`.

```bash
node -v
pm2 show nest-angular-starter
systemctl is-enabled "pm2-$USER"
# Save only when the API is online. Never force-save an empty list.
pm2 save
```

## 5. Install nginx

```bash
sudo apt install nginx
sudo systemctl status nginx
```

### Reverse proxy

Disable the default page and create a new site:

```bash
sudo unlink /etc/nginx/sites-enabled/default
sudo nano /etc/nginx/sites-available/reverse-proxy.conf
```

Paste, replacing `<api-domain>`:

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name <api-domain>;
    server_tokens off;

    access_log /var/log/nginx/reverse-access.log;
    error_log /var/log/nginx/reverse-error.log;

    # Maximum request body, including file uploads
    client_max_body_size 10M;

    gzip on;
    gzip_disable "msie6";
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_buffers 16 8k;
    gzip_http_version 1.1;
    gzip_min_length 256;
    gzip_types
        application/atom+xml
        application/geo+json
        application/javascript
        application/x-javascript
        application/json
        application/ld+json
        application/manifest+json
        application/rdf+xml
        application/rss+xml
        application/xhtml+xml
        application/xml
        font/eot
        font/otf
        font/ttf
        image/svg+xml
        text/css
        text/javascript
        text/plain
        text/xml;

    location / {
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        # The API reads this header first, so don't let clients set it
        proxy_set_header X-Client-IP "";
        proxy_pass http://127.0.0.1:8200;
    }
}
```

Activate, test and restart:

```bash
sudo ln -s /etc/nginx/sites-available/reverse-proxy.conf /etc/nginx/sites-enabled/reverse-proxy.conf
sudo nginx -t
sudo systemctl restart nginx
```

### If you use WebSockets

The starter has no WebSocket support, so the config above doesn't forward upgrade requests. If
you add sockets (for example a NestJS gateway), make these changes.

Above the `server` block:

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}
```

Inside `location /`:

```nginx
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection $connection_upgrade;
# nginx closes a connection that is silent for 60s by default
proxy_read_timeout 3600s;
```

The `map` sends `Connection: upgrade` only when the client asks for an upgrade.

The API also runs one worker per CPU core (`backend/src/bootstrap/run-cluster.ts`). With
Socket.IO, either allow only the `websocket` transport or add sticky sessions, otherwise the
long-polling handshake fails. Sending a message to clients connected to other workers needs a
shared adapter, such as the Redis adapter.

### SSL

First add an A DNS record for `<api-domain>` pointing at the server.

```bash
sudo snap install --classic certbot
sudo certbot --nginx
```

Check the auto-renew timer (a certificate lasts 90 days):

```bash
sudo systemctl list-timers | grep cert
```

You should see `snap.certbot.renew`.

## 6. Rate limiting behind a proxy

The API limits each IP to 20 requests in 10 seconds (`ThrottlerModule` in
`backend/src/app.module.ts`). Behind nginx, every request reaches the API from `127.0.0.1`, so
the API has to take the visitor's IP from the `X-Forwarded-For` header that nginx sets.
`app.trustProxyHops: 1` in `backend/config/production.ts` and `stage.ts` does that. Without it,
**all visitors share one limit**.

This is safe only while the API port is closed to the public and nginx overwrites
`X-Forwarded-For`, as in the config above. If you expose the API directly, remove the setting.

Each cluster worker counts requests separately, so on a server with N cores one IP can make up
to N × 20 requests in 10 seconds. For an exact limit, give the throttler a shared store such as
Redis.

### Behind Cloudflare

With Cloudflare in front, nginx sees Cloudflare's address instead of the visitor's. Many
visitors then share a limit, and login records show the wrong IP.

In Cloudflare:

- Set the API's DNS record to **Proxied**.
- Use SSL mode **Full (strict)** with the certificate configured above.
- Keep **Remove visitor IP headers** and **Pseudo IPv4** off, so nginx receives the visitor
  address in `CF-Connecting-IP`.
- Add a **Bypass cache** rule for the API host name.

[Cloudflare visitor IP headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/) ·
[Full (strict)](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/)

On the server, check that `nginx -V 2>&1` includes `--with-http_realip_module`.

1. Restore real visitor IPs in nginx

This writes Cloudflare's published ranges into an nginx config:

```bash
CF_IPS=$(curl -fsS https://www.cloudflare.com/ips-v4 && echo && curl -fsS https://www.cloudflare.com/ips-v6) || echo "FAILED, stop here"

{ for ip in $CF_IPS; do echo "set_real_ip_from $ip;"; done
  echo "real_ip_header CF-Connecting-IP;"; } | sudo tee /etc/nginx/conf.d/cloudflare-realip.conf

sudo nginx -t && sudo systemctl reload nginx
```

2. Allow web traffic only from Cloudflare

Otherwise, anyone who finds your server's IP can bypass Cloudflare. In the same shell:

```bash
for ip in $CF_IPS; do
  sudo ufw allow proto tcp from "$ip" to any port 80,443 comment 'cloudflare'
done
sudo ufw status numbered
```

3. Delete the old rules that open 80/443 to everyone.

```bash
sudo ufw delete allow 'Nginx Full'
```

### Verify

After the API is running:

1. Call it from outside the server and check that `/var/log/nginx/reverse-access.log` shows your
   public IP.
2. Send more than N × 20 requests within 10 seconds (N is the number of cores):

   ```bash
   for i in $(seq 1 100); do curl -s -o /dev/null -w "%{http_code}\n" https://<api-domain>/v1/users; done | sort | uniq -c
   ```

   You should get some `401` responses and then `429`.

3. While you are limited, a request from another network should still get `401`.

## 7. Install git and log in

```bash
sudo apt install git
```

Install the GitHub CLI:

```bash
(type -p wget >/dev/null || (sudo apt update && sudo apt install wget -y)) \
  && sudo mkdir -p -m 755 /etc/apt/keyrings \
  && out=$(mktemp) && wget -nv -O$out https://cli.github.com/packages/githubcli-archive-keyring.gpg \
  && cat $out | sudo tee /etc/apt/keyrings/githubcli-archive-keyring.gpg > /dev/null \
  && sudo chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg \
  && sudo mkdir -p -m 755 /etc/apt/sources.list.d \
  && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" | sudo tee /etc/apt/sources.list.d/github-cli.list > /dev/null \
  && sudo apt update \
  && sudo apt install gh -y
```

```bash
gh auth login
gh auth setup-git
```

## 8. Build and deploy

The source repository is never cloned on the server. You build locally, copy the output into a
**deploy repository**, push it, and pull it on the server.

### One-time setup

Create private repositories for the build output and clone them next to the project:

| Environment | Backend           | User UI              | Admin UI                |
| ----------- | ----------------- | -------------------- | ----------------------- |
| Production  | `<project>-prod`  | `<project>-ui-prod`  | `<project>-admin-prod`  |
| Stage       | `<project>-stage` | `<project>-ui-stage` | `<project>-admin-stage` |

Each needs at least one commit, so that `git pull` works. Set `projectName` at the top of
[prepare-prod.sh](../../prepare-prod.sh) and [prepare-stage.sh](../../prepare-stage.sh), and
`name` in [ecosystem.config.cjs](../../backend/ecosystem.config.cjs).

### Configure the environment

In `backend/config/production.ts` (or `stage.ts`):

- `db.mongoUri`: your database name, with `replicaSet=rs0`.
- `auth.jwtSecret` and `auth.jwtRefreshSecret`: replace both with different random values
  (`openssl rand -base64 48`).
- `app.corsOrigins`: the URLs of the deployed user and admin UIs. It is empty in
  `production.ts`.

These values are built into the output. The only environment variable you set is `NODE_ENV`,
which PM2 does. Anyone who can read the source or deploy repository can read the secrets, so
keep both private.

Also set the API URL in each UI's `env.js`
(`frontend/projects/*/src/environments/<environment>/env.js`) to
`https://<api-domain>/v1`.

### Build

From the project root:

```bash
./prepare-prod.sh
```

or, for stage:

```bash
./prepare-stage.sh
```

The script builds everything, resets the three deploy repositories to their latest commit and
copies the new build into them. `prepare-prod.sh` runs only on `main` or `master`.

Review, commit and push each deploy repository:

```bash
cd ../<project>-prod && git add -A && git commit -m "deploy" && git push
```

### First deploy

On the server:

```bash
gh repo clone <owner>/<project>-prod ~/<project>
cd ~/<project>
npm ci --omit=dev
```

Set up the database (below), then start the API:

```bash
pm2 start ecosystem.config.cjs --env production
pm2 save
```

Use `--env stage` on stage. `pm2 save` makes PM2 restart the API after a reboot.

### Updates

```bash
cd ~/<project>
git pull
npm ci --omit=dev
pm2 restart ecosystem.config.cjs --env production
```

Logs:

```bash
pm2 logs
```

### Database migrations

With `migrations.runOnStartup` set (the default for stage and production), pending
[migrations](../migrations.md) run on every start, before any worker accepts requests. If one
fails, the process exits and PM2 keeps restarting it, so the API stays down. Check `pm2 logs`
for the migration name and error, then deploy a fix. The failed step is retried on the next
start. A transactional migration leaves no partial writes behind.

Back up the database (`mongodump`) before deploying a migration that changes or deletes data.

To run them by hand, in `~/<project>`:

```bash
npm run migrations:status:prod
```

```bash
npm run migrations:up:prod
```

Roll back to a migration (`0` reverts everything). Without `--yes` it only prints the plan:

```bash
npm run migrations:down:prod -- --to=<name> --yes
```

Use the `:stage` variants on stage. Rolling back is for deploying older code: with
`runOnStartup` on, a restart of the current build applies the migrations again.

Uploaded files are stored in `~/<project>/uploads`. They are not in git, so include them in your
backups, together with the database (`mongodump`).

## 9. First start: set up the database

On the server, in `~/<project>`:

```bash
npm run init-db:prod
```

On stage:

```bash
npm run init-db:stage
```

It creates an `admin` user with a random password and the default tasks. **Save the password
when it is printed**, it is not shown again.

Run it once, on an empty database. A second run stops because the user already exists.

These two commands work only in the deployed build. They run the same script as `init-db:dev`
(`backend/src/maintenance/db-setup.ts`), which skips the demo accounts when `NODE_ENV` is
`stage` or `production`.

Indexes are declared on the models and built by the app.

With `app.enableTasks` set, the first worker runs the active tasks. You can manage them in the
admin UI.
