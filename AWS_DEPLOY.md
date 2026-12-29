# Deploying GitaScroll on AWS (`ap-south-1` · Project: `new project`)

This guide deploys **GitaScroll** as a live full-stack website (supporting streaming Sanskrit audio, Ask Krishna AI, WebSocket Live Calls, and PostgreSQL) **plus** a direct-download Android `.apk` (no Google Play Store required).

> All Regional resources must stay in your project's selected Region: **`ap-south-1`** (Mumbai), using AWS CLI profile **`gitascroll`**.

---

## 1. Prerequisites & Sign-In

```bash
aws configure set region ap-south-1 --profile gitascroll
aws login --remote --region ap-south-1 --profile gitascroll
aws sts get-caller-identity --profile gitascroll
```

*(If a service isn't available on your current plan, check `aws freetier get-account-plan-state --profile gitascroll` and verify supported services in AWS Settings > Billing.)*

---

## 2. Database: Amazon RDS for PostgreSQL (`ap-south-1`)

Create a PostgreSQL instance in **`ap-south-1`** (e.g., `db.t4g.micro`, database name `gitascroll`), then configure your server environment variables:

```env
SQL_HOST="<your-rds-endpoint>.ap-south-1.rds.amazonaws.com"
SQL_PORT="5432"
SQL_SSL="true"
SQL_SSL_REJECT_UNAUTHORIZED="false"
SQL_USER="<db-username>"
SQL_PASSWORD="<db-password>"
SQL_DB_NAME="gitascroll"
GEMINI_API_KEY="<your-gemini-api-key>"
ADMIN_EMAIL="gatechaparv@gmail.com"
NODE_ENV="production"
PORT="3000"
```

Push the Drizzle schema once the database is reachable:

```bash
npx drizzle-kit push --config src/db/drizzle.config.ts
```

---

## 3. Website Hosting (Container with WebSocket Support)

Because GitaScroll uses Express + WebSockets (`ws`) for Live Call with Krishna and streaming PCM audio (`/api/tts/stream`), deploy the included **`Dockerfile`** to a container host in **`ap-south-1`**:

1. **Amazon ECR:** Create repository `gitascroll` in `ap-south-1` and push the Docker image built from `./Dockerfile`.
   ```bash
   aws ecr create-repository --repository-name gitascroll --region ap-south-1 --profile gitascroll
   ```
   Pass optional public build args at `docker build` time:
   ```bash
   docker build \
     --build-arg VITE_APK_DOWNLOAD_URL="https://<your-apk-url>/downloads/GitaScroll.apk" \
     -t gitascroll:latest .
   ```
2. **Container Runtime (choose one):**
   - **Amazon Lightsail Container Service** (simplest HTTPS + WebSockets in `ap-south-1`, predictable monthly pricing)
   - **Amazon ECS Fargate + Application Load Balancer (HTTPS/WSS)** (production scalable option)
   - **EC2 (`t4g.small` / `t3.small`) + Caddy/Nginx HTTPS reverse proxy** (lowest cost, supports WebSockets out of the box)
   - **Health Check Path:** `/api/health` (port `3000`)
3. **Firebase Auth Domain:** Add your live AWS HTTPS domain to **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works smoothly.

---

## 4. Direct Mobile App Download (No Play Store)

### Option A — Android + iOS PWA (Works Immediately)
Once GitaScroll is hosted over HTTPS, users visit the website and tap **"Install on Phone"** (or *Add to Home Screen* on iOS Safari / *Install App* on Android Chrome). No store review required.

### Option B — Direct Android `.apk` Download (Sideloading)
1. Push this repo to GitHub.
2. Open **GitHub → Actions → "Build Android APK (Direct Download)" → Run workflow**.
   - Enter your live AWS HTTPS website URL (`app_url`).
   - GitHub Actions compiles **`GitaScroll.apk`** with Capacitor (including `RECORD_AUDIO` permission for Live Call with Krishna and your GitaScroll icons).
3. Download **`GitaScroll-Android-APK`** from the workflow run — OR configure these optional GitHub Repository Variables/Secrets for automatic S3 publishing in `ap-south-1`:
   - Variable `GITASCROLL_APP_URL`: your live AWS website URL
   - Variable `GITASCROLL_APK_S3_BUCKET`: your S3 bucket name in `ap-south-1`
   - Secret `AWS_ROLE_ARN`: GitHub OIDC IAM role allowed to `s3:PutObject` to `downloads/GitaScroll.apk`
   - Optional Release Signing Secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
4. Set `VITE_APK_DOWNLOAD_URL` to your public S3 / CloudFront download URL when building the Docker image. GitaScroll automatically shows **"Download APK"** inside the Profile page and mobile Install modal.
