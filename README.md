# Nixsoft Technologies - Corporate Website

This repository contains the source code for the Nixsoft Technologies corporate website, featuring an AI-powered assistant for client engagement.

## Features

- **Enterprise DevOps & Cloud Solutions**
- **Security & Compliance Monitoring**
- **AI-Powered Support Bot (NixBot)**
- **Responsive Modern Design**

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. For the NixBot chat, put `XAI_API_KEY` (Grok) and/or `DEEPSEEK_API_KEY` in `server/.env`
   (along with `ADMIN_PASSWORD`) and start the backend: `cd server && npm install && npm start`.
   Keys never go in `.env.local`, which is bundled into the browser.
3. Run the app:
   `npm run dev`

## Deploy (production, EC2)

`main` is the deploy branch; every change goes through a pull request. On the server:

```bash
cd /home/ec2-user/nixsoft-technologies-v1-301225 && git pull && bash scripts/deploy.sh
```

`scripts/deploy.sh` rebuilds `app` and `server` (pass `app` to deploy only the website), tests the new nginx config before switching, reloads `nginx-proxy`, waits until the site and API answer, then submits changed pages to IndexNow. If a check fails it stops and prints what to run next; the IndexNow step is skipped.

New, edited and unpublished WordPress posts go live without a manual deploy. A systemd timer runs `scripts/blog-rebuild-watch.sh` every 10 minutes. When the post list has changed, it runs `scripts/deploy.sh app`. It never runs `git pull`, so code changes still need the command above. Install it once with `bash scripts/install-blog-rebuild-timer.sh`, run the same way you deploy; the timer runs as the owner of the checkout. Read its logs with `journalctl -u nixsoft-blog-rebuild --since today`.
