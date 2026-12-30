# BYM Riječ — Novogodišnja QR Wordle potraga za poklonima

Bosanska/hrvatska/srpska Wordle web aplikacija (**riječi od 5 bosanskih slova**, uključujući **Dž**, **Lj** i **Nj** kao po jedno slovo, 6 pokušaja) napravljena u **React + TanStack Start (SSR) + Tailwind CSS v4 + PostgreSQL**, spremna za Docker deployment na VPS iza sistemskog **Caddy** reverse proxyja na `127.0.0.1:2027`.

---

## 1. Deployment na VPS (Docker + sistemski Caddy)

1. **Klonirajte projekat i kreirajte `.env`**
   ```bash
   cp .env.example .env
   nano .env
   ```
   Podesite jaku lozinku (`POSTGRES_PASSWORD`, uskladite i u `DATABASE_URL`) i vaš javni `APP_BASE_URL` (npr. `https://pokloni.vasadomena.com`).

2. **Pokrenite aplikaciju i PostgreSQL u Dockeru**
   ```bash
   docker compose up -d --build
   ```
   - Aplikacija sluša isključivo na **`127.0.0.1:2027`** (nije javno izložena).
   - PostgreSQL na prvom pokretanju automatski primjenjuje `db/schema.sql` i učitava svih 308 riječi iz `db/seed-words.sql`.

3. **Podesite sistemski Caddy (`/etc/caddy/Caddyfile`)**
   Pogledajte [Caddyfile.example](./Caddyfile.example):
   ```caddy
   pokloni.vasadomena.com {
       encode zstd gzip

       @static path /assets/*
       header @static Cache-Control "public, max-age=31536000, immutable"

       reverse_proxy 127.0.0.1:2027
   }
   ```
   Zatim učitajte novu Caddy konfiguraciju:
   ```bash
   sudo systemctl reload caddy
   ```

---

## 2. Generisanje SQL fajla za riječi i uvoz u bazu

- **Generisanje SQL fajla iz `.txt` liste riječi** (podrazumijevano `data/seed-words.txt` → `db/seed-words.sql`):
  ```bash
  ./scripts/generate-words-sql.sh
  # Ili sa vlastitim ulaznim/izlaznim fajlom:
  ./scripts/generate-words-sql.sh moje-rijeci.txt db/moje-rijeci.sql
  ```

- **Uvoz generisanog SQL fajla u PostgreSQL bazu** (automatski koristi lokalni `psql` ili `docker compose exec` na VPS-u):
  ```bash
  ./scripts/import-words-sql.sh
  # Ili drugi SQL fajl:
  ./scripts/import-words-sql.sh db/moje-rijeci.sql
  ```

- **Direktna komanda za uvoz (bez skripte)**:
  ```bash
  # Preko Docker PostgreSQL kontejnera na VPS-u:
  docker compose exec -T postgres psql -U bym -d bym_word < db/seed-words.sql

  # Ili direktno preko lokalnog psql:
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/seed-words.sql
  ```

---

## 3. Upravljanje QR linkovima i riječima

Sve skripte automatski rade i na VPS-u bez instaliranog `psql` ili `node` na hostu (koriste Docker kontejnere kao fallback):

- **Generisanje jedinstvenog QR linka za primaoca** (`randomBytes(32).base64url`, ime normalizovano u mala slova):
  ```bash
  ./scripts/generate-slug.sh "Admir"
  ./scripts/generate-slug.sh "Željko"
  # Ili interaktivno:
  ./scripts/generate-slug.sh
  ```

- **Brzo dodavanje novih riječi od 5 bosanskih slova**:
  ```bash
  ./scripts/add-words.sh "Ljubav" "Božić" "Sanjke" "Džepni"
  ./scripts/add-words.sh -f nove-rijeci.txt
  ```

---

## 4. Lokalni razvoj i testovi

```bash
npm install
npm test
npm run typecheck
npm run dev
```
