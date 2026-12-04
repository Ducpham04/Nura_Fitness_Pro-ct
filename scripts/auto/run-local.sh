#!/usr/bin/env bash
# ============================================================================
# Viway Fitness Pro — dựng toàn bộ hệ thống local bằng MỘT lệnh (A01)
#
#   scripts/auto/run-local.sh            # = start: Postgres + backend + frontend + tài khoản test
#   scripts/auto/run-local.sh stop       # tắt backend, frontend, Postgres (giữ dữ liệu)
#   scripts/auto/run-local.sh status     # xem cái gì đang chạy
#   scripts/auto/run-local.sh seed       # chỉ tạo lại 2 tài khoản test (khi backend đang chạy)
#   scripts/auto/run-local.sh frontend   # chỉ bật frontend (khi không build được backend)
#   scripts/auto/run-local.sh reset      # stop + XOÁ database viway_auto (chỉ DB riêng của script)
#
# Script dùng database RIÊNG `viway_auto` (không phải `fit_challenge`) để không
# chạy Flyway hay sửa dữ liệu trên DB dev sẵn có của Đức.
# Postgres: dùng docker (service `db` trong docker-compose.local.yml) nếu docker
# daemon chạy được; nếu không thì tự dùng Postgres cài sẵn trên máy (initdb vào
# .auto-local/pgdata). Backend chạy profile `local` + bật Flyway để có schema và
# dữ liệu seed (V1…Vn). Frontend chạy `vite` ở cổng 5173 (proxy /api → 8080).
#
# Mật khẩu 2 tài khoản test nằm trong `.env.auto` ở gốc repo (tự sinh ngẫu nhiên
# lần đầu, đã bị .gitignore chặn — KHÔNG commit file này).
# Không gọi dịch vụ AI: AI service không được bật, app dùng fallback ở dev.
# ============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STATE="$ROOT/.auto-local"
ENV_FILE="$ROOT/.env.auto"
mkdir -p "$STATE"

DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-viway_auto}"   # DB riêng, không đụng DB dev fit_challenge hiện có
DB_USER="postgres"
DB_PASS="${DB_PASS:-123456}"   # mật khẩu dev mặc định giống docker-compose.local.yml
BACKEND_PORT=8080
FRONTEND_PORT="${FRONTEND_PORT:-5173}"
API="http://localhost:$BACKEND_PORT"

log()  { printf '\033[1;32m[run-local]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[run-local]\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31m[run-local]\033[0m %s\n' "$*" >&2; exit 1; }

# ---------------------------------------------------------------- .env.auto
ensure_env() {
  if [[ ! -f "$ENV_FILE" ]]; then
    local up ap
    up="$(head -c 18 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 14)"
    ap="$(head -c 18 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 14)"
    cat > "$ENV_FILE" <<EOF
# Sinh tự động bởi scripts/auto/run-local.sh — chỉ dùng cho máy local, KHÔNG commit.
AUTO_USER_EMAIL=user@viway.test
AUTO_USER_PASSWORD=Vw${up}1
AUTO_ADMIN_EMAIL=admin@viway.test
AUTO_ADMIN_PASSWORD=Vw${ap}1
EOF
    log "Đã tạo $ENV_FILE (mật khẩu tài khoản test)."
  fi
  set -a; # shellcheck disable=SC1090
  source "$ENV_FILE"; set +a
}

# ---------------------------------------------------------------- Postgres
docker_ok() { command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; }

pg_bin() {
  local d
  local want="" d
  [[ -f "$STATE/pgdata/PG_VERSION" ]] && want="$(cat "$STATE/pgdata/PG_VERSION")"
  if [[ -n "$want" && -x "/usr/lib/postgresql/$want/bin/pg_ctl" ]]; then echo "/usr/lib/postgresql/$want/bin"; return; fi
  for d in $(ls -d /usr/lib/postgresql/*/bin /usr/local/opt/postgresql*/bin /opt/homebrew/opt/postgresql*/bin 2>/dev/null | sort -V -r); do
    [[ -x "$d/pg_ctl" ]] && { echo "$d"; return; }
  done
  command -v pg_ctl >/dev/null 2>&1 && dirname "$(command -v pg_ctl)"
}

# Postgres từ chối chạy bằng root → chạy dưới user postgres nếu đang là root.
as_pg() {
  if [[ "$(id -u)" == "0" ]]; then runuser -u postgres -- "$@"; else "$@"; fi
}

# Chạy psql: dùng psql trên máy nếu có; nếu không (máy chỉ cài Docker) thì chạy psql
# bên trong container `db`. Tham số đầu là tên database.
pg_sql() {
  local db="$1"; shift
  if command -v psql >/dev/null 2>&1; then
    PGPASSWORD="$DB_PASS" psql -h localhost -p "$DB_PORT" -U "$DB_USER" -d "$db" "$@"
  elif docker_ok; then
    docker compose -f "$ROOT/docker-compose.local.yml" exec -T db psql -U "$DB_USER" -d "$db" "$@"
  else
    warn "Không có psql trên máy và không có docker — cần cài PostgreSQL client."; return 127
  fi
}

pg_ready() { pg_sql postgres -tAc 'select 1' >/dev/null 2>&1; }

start_db() {
  if pg_ready; then log "Postgres đã chạy ở cổng $DB_PORT."; ensure_database; return; fi
  if docker_ok; then
    log "Bật Postgres bằng docker (docker-compose.local.yml → db)…"
    [[ "$DB_PORT" == "5432" ]] || die "Chế độ docker chỉ hỗ trợ DB_PORT=5432 (cố định trong docker-compose.local.yml)."
    POSTGRES_PASSWORD="$DB_PASS" docker compose -f "$ROOT/docker-compose.local.yml" up -d db
    echo docker > "$STATE/db.mode"
  else
    local bin; bin="$(pg_bin)" || true
    [[ -n "${bin:-}" ]] || die "Không có docker daemon và không tìm thấy Postgres cài sẵn (pg_ctl)."
    if [[ "$(id -u)" == "0" ]]; then
      id postgres >/dev/null 2>&1 && command -v runuser >/dev/null 2>&1 \
        || die "Đang chạy bằng root nhưng không có user 'postgres'/runuser để chạy Postgres. Hãy chạy bằng user thường."
    fi
    local data="$STATE/pgdata"
    if [[ ! -f "$data/PG_VERSION" ]]; then
      log "Khởi tạo Postgres local ở $data…"
      mkdir -p "$data"; [[ "$(id -u)" == "0" ]] && chown postgres "$data"
      local pw="$STATE/.pgpw"; printf '%s\n' "$DB_PASS" > "$pw"; [[ "$(id -u)" == "0" ]] && chown postgres "$pw"
      as_pg "$bin/initdb" -D "$data" -U "$DB_USER" --pwfile="$pw" -A scram-sha-256 -E UTF8 --locale=C.UTF-8 >/dev/null
      rm -f "$pw"
    fi
    if [[ "$(id -u)" == "0" ]]; then chown -R postgres "$data"; touch "$STATE/postgres.log"; chown postgres "$STATE/postgres.log"; fi
    log "Bật Postgres local (không có docker daemon)…"
    as_pg "$bin/pg_ctl" -D "$data" -l "$STATE/postgres.log" -o "-p $DB_PORT -k /tmp" -w start >/dev/null
    echo local > "$STATE/db.mode"
  fi
  for _ in $(seq 1 60); do pg_ready && break; sleep 1; done
  pg_ready || die "Postgres không lên sau 60s."
  ensure_database
}

ensure_database() {
  local exists
  exists="$(pg_sql postgres -tAc "select 1 from pg_database where datname='$DB_NAME'")"
  if [[ "$exists" != "1" ]]; then
    pg_sql postgres -qc "create database $DB_NAME" >/dev/null
    log "Đã tạo database $DB_NAME."
  fi
  # An toàn: không để Flyway baseline lên một DB do ddl-auto tạo (có users nhưng chưa có lịch sử Flyway).
  local has_users has_fw
  has_users="$(psql_app "select to_regclass('public.users') is not null")"
  has_fw="$(psql_app "select to_regclass('public.flyway_schema_history') is not null")"
  if [[ "$has_users" == "t" && "$has_fw" != "t" ]]; then
    die "Database $DB_NAME đã có bảng nhưng chưa có lịch sử Flyway — dừng để không ghi đè. Đặt DB_NAME khác hoặc chạy '$0 reset'."
  fi
}

stop_db() {
  local mode; mode="$(cat "$STATE/db.mode" 2>/dev/null || true)"
  if [[ "$mode" == "docker" ]] && docker_ok; then
    docker compose -f "$ROOT/docker-compose.local.yml" stop db
  elif [[ "$mode" == "local" ]]; then
    local bin; bin="$(pg_bin)" || true
    [[ -n "$bin" ]] && as_pg "$bin/pg_ctl" -D "$STATE/pgdata" -m fast stop >/dev/null 2>&1 || true
  fi
  rm -f "$STATE/db.mode"
}

# ---------------------------------------------------------------- Backend
backend_up() { curl -fsS "$API/actuator/health" >/dev/null 2>&1; }

start_backend() {
  if backend_up; then log "Backend đã chạy ở $API."; return; fi
  local jar
  jar="$(ls "$ROOT"/backend/target/*.jar 2>/dev/null | grep -v original | head -1 || true)"
  if [[ -z "$jar" || -n "$(find "$ROOT/backend/src" "$ROOT/backend/pom.xml" -newer "$jar" -print -quit 2>/dev/null)" ]]; then
    log "Build backend (mvnw package -DskipTests)…"
    # Thử Maven wrapper trước, nếu không tải được bản Maven của wrapper thì dùng `mvn` cài sẵn.
    if ! (cd "$ROOT/backend" && ./mvnw -q -B -DskipTests package) > "$STATE/backend-build.log" 2>&1; then
      command -v mvn >/dev/null 2>&1 && (cd "$ROOT/backend" && mvn -q -B -DskipTests package) >> "$STATE/backend-build.log" 2>&1 \
        || die "Build backend lỗi (cần mạng tới Maven Central lần đầu) — xem $STATE/backend-build.log"
    fi
    jar="$(ls "$ROOT"/backend/target/*.jar 2>/dev/null | grep -v original | head -1 || true)"
    [[ -n "$jar" ]] || die "Build xong nhưng không thấy file jar trong backend/target."
  fi
  log "Bật backend (profile local, Flyway bật)…"
  (
    cd "$ROOT/backend"
    SPRING_PROFILES_ACTIVE=local \
    SPRING_FLYWAY_ENABLED=true \
    SPRING_FLYWAY_BASELINE_ON_MIGRATE=true \
    SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:$DB_PORT/$DB_NAME" \
    SPRING_DATASOURCE_USERNAME="$DB_USER" \
    SPRING_DATASOURCE_PASSWORD="$DB_PASS" \
    SPRING_JPA_SHOW_SQL=false \
    LOGGING_LEVEL_ORG_HIBERNATE_SQL=WARN \
    LOGGING_LEVEL_ORG_HIBERNATE_TYPE_DESCRIPTOR_SQL_BASICBINDER=WARN \
    LOGGING_LEVEL_ORG_SPRINGFRAMEWORK_SECURITY=INFO \
    SPRING_DEVTOOLS_RESTART_ENABLED=false \
    nohup java -jar "$jar" > "$STATE/backend.log" 2>&1 &
    echo $! > "$STATE/backend.pid"
  )
  local pid; pid="$(cat "$STATE/backend.pid")"
  for _ in $(seq 1 120); do
    backend_up && break
    kill -0 "$pid" 2>/dev/null || die "Backend đã thoát — xem $STATE/backend.log"
    sleep 2
  done
  backend_up || { kill_pid backend; die "Backend không lên sau 4 phút — xem $STATE/backend.log"; }
  log "Backend sẵn sàng: $API"
}

# ---------------------------------------------------------------- Tài khoản test
register() { # email password fullname
  local code
  code="$(curl -s -o "$STATE/register.out" -w '%{http_code}' -X POST "$API/api/auth/register" \
    -H 'Content-Type: application/json' \
    -d "{\"fullName\":\"$3\",\"email\":\"$1\",\"password\":\"$2\"}")"
  case "$code" in
    200|201) log "Đã tạo tài khoản $1." ;;
    409) log "Tài khoản $1 đã có sẵn." ;;
    *) warn "Đăng ký $1 trả HTTP $code: $(head -c 300 "$STATE/register.out")" ;;
  esac
}

psql_app() { pg_sql "$DB_NAME" -v ON_ERROR_STOP=1 -tAc "$1"; }

seed_accounts() {
  register "$AUTO_USER_EMAIL"  "$AUTO_USER_PASSWORD"  "Người dùng Test"
  register "$AUTO_ADMIN_EMAIL" "$AUTO_ADMIN_PASSWORD" "Quản trị Test"
  # Nâng tài khoản admin lên role ADMIN (chỉ trên DB dev local).
  psql_app "update users set role_id = (select role_id from roles where role_name='ADMIN' order by role_id limit 1)
            where email='$AUTO_ADMIN_EMAIL'" >/dev/null
  # Kiểm tra đăng nhập được bằng cả hai tài khoản.
  local who em pw ok=1
  for who in user admin; do
    if [[ $who == user ]]; then em="$AUTO_USER_EMAIL"; pw="$AUTO_USER_PASSWORD"; else em="$AUTO_ADMIN_EMAIL"; pw="$AUTO_ADMIN_PASSWORD"; fi
    if curl -fsS -X POST "$API/api/auth/login" -H 'Content-Type: application/json' \
         -d "{\"email\":\"$em\",\"password\":\"$pw\"}" >/dev/null; then
      log "Đăng nhập OK: $em"
    else
      warn "Đăng nhập THẤT BẠI: $em"; ok=0
    fi
  done
  [[ $ok == 1 ]] || warn "Có tài khoản không đăng nhập được. Nếu đã đổi .env.auto, chạy: $0 reset && $0"
}

# ---------------------------------------------------------------- Frontend
frontend_up() { curl -fsS "http://localhost:$FRONTEND_PORT/" >/dev/null 2>&1; }

start_frontend() {
  if frontend_up; then log "Frontend đã chạy ở http://localhost:$FRONTEND_PORT."; return; fi
  if [[ ! -d "$ROOT/frontend/node_modules" ]]; then
    log "Cài thư viện frontend (npm ci)…"
    (cd "$ROOT/frontend" && npm ci --no-audit --no-fund) > "$STATE/npm-ci.log" 2>&1 || die "npm ci lỗi — xem $STATE/npm-ci.log"
  fi
  log "Bật frontend (vite)…"
  (
    cd "$ROOT/frontend"
    # VITE_API_URL rỗng → gọi /api tương đối, đi qua proxy của vite (tránh CORS).
    VITE_API_URL='' PORT="$FRONTEND_PORT" nohup ./node_modules/.bin/vite --port "$FRONTEND_PORT" --strictPort > "$STATE/frontend.log" 2>&1 &
    echo $! > "$STATE/frontend.pid"
  )
  for _ in $(seq 1 60); do frontend_up && break; sleep 1; done
  frontend_up || die "Frontend không lên — xem $STATE/frontend.log"
}

kill_pid() {
  local f="$STATE/$1.pid"
  if [[ -f "$f" ]]; then
    local p; p="$(cat "$f")"
    # Chỉ giết nếu PID vẫn là java/node (tránh giết nhầm khi PID bị tái dùng).
    if ! ps -p "$p" -o comm= 2>/dev/null | grep -Eq 'java|node'; then rm -f "$f"; return; fi
    kill "$p" 2>/dev/null || true
    for _ in $(seq 1 20); do kill -0 "$p" 2>/dev/null || break; sleep 0.5; done
    kill -9 "$p" 2>/dev/null || true
    rm -f "$f"
  fi
}

status() {
  pg_ready      && echo "Postgres : chạy (cổng $DB_PORT, $(cat "$STATE/db.mode" 2>/dev/null || echo ngoài))" || echo "Postgres : tắt"
  backend_up    && echo "Backend  : chạy ($API)"                       || echo "Backend  : tắt"
  frontend_up   && echo "Frontend : chạy (http://localhost:$FRONTEND_PORT)" || echo "Frontend : tắt"
}

case "${1:-start}" in
  start)
    ensure_env; start_db; start_backend; seed_accounts; start_frontend
    echo
    log "Xong. Mở http://localhost:$FRONTEND_PORT"
    log "Tài khoản test: $AUTO_USER_EMAIL / $AUTO_ADMIN_EMAIL (mật khẩu trong .env.auto)"
    log "Log: $STATE/{backend,frontend,postgres}.log"
    ;;
  seed)   ensure_env; seed_accounts ;;
  frontend) start_frontend; log "Chỉ bật frontend: http://localhost:$FRONTEND_PORT (các trang cần đăng nhập sẽ lỗi nếu backend tắt)." ;;
  stop)   kill_pid frontend; kill_pid backend; stop_db; log "Đã tắt." ;;
  status) status ;;
  reset)
    kill_pid frontend; kill_pid backend
    if pg_ready; then
      pg_sql postgres -qc "drop database if exists $DB_NAME" >/dev/null
      log "Đã xoá database $DB_NAME."
    fi
    stop_db
    rm -rf "$STATE/pgdata"
    ;;
  *) die "Lệnh không hợp lệ: $1 (start|stop|status|seed|frontend|reset)" ;;
esac
