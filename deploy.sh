#!/usr/bin/env bash
if [ -f /usr/local/bin/smart-deploy-lib.sh ]; then source /usr/local/bin/smart-deploy-lib.sh; fi
# ==============================================================================
# Venner-Hisab Production Deployment Script
# ==============================================================================
# Domain: venner-hisab.vennerwp.com
# Path:   /var/www/vhosts/vennerwp.com/venner-hisab.vennerwp.com
# ==============================================================================

set -eo pipefail

# ANSI Color Codes
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="${ROOT_DIR}/backend"
FRONTEND_DIR="${ROOT_DIR}/frontend"
VENV_DIR="${BACKEND_DIR}/venv"
PID_FILE="${ROOT_DIR}/.backend.pid"

# Parse Flags
DEPLOY_FRONTEND=true
DEPLOY_BACKEND=true
RESTART_ONLY=false
DO_GIT_PULL=false
GIT_STASH=false

for arg in "$@"; do
    case "$arg" in
        --frontend-only|--frontend)
            DEPLOY_BACKEND=false
            ;;
        --backend-only|--backend)
            DEPLOY_FRONTEND=false
            ;;
        --restart-only|--restart)
            RESTART_ONLY=true
            DEPLOY_FRONTEND=false
            DEPLOY_BACKEND=false
            ;;
        --pull|--git)
            DO_GIT_PULL=true
            ;;
        --no-git)
            DO_GIT_PULL=false
            ;;
        --stash)
            GIT_STASH=true
            DO_GIT_PULL=true
            ;;
        --help|-h)
            echo "Usage: ./deploy.sh [OPTIONS] or bash deploy.sh [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --frontend-only, --frontend   Only build and copy frontend assets"
            echo "  --backend-only, --backend     Only update backend dependencies & restart"
            echo "  --restart-only, --restart     Only restart backend service"
            echo "  --pull, --git                 Execute git pull (default: skipped)"
            echo "  --stash                       Stash changes and git pull"
            echo "  --help, -h                    Show this help message"
            exit 0
            ;;
        *)
            echo -e "${YELLOW}[!] Unknown option: $arg${NC}"
            ;;
    esac
done

echo -e "${BLUE}================================================================${NC}"
echo -e "${BLUE}        🚀 Starting Venner-Hisab Deployment                      ${NC}"
echo -e "${BLUE}================================================================${NC}"
echo -e "Project Directory: ${ROOT_DIR}"
echo -e "Date: $(date '+%Y-%m-%d %H:%M:%S')"
echo ""

# ------------------------------------------------------------------------------
# 1. Git Pull (Optional)
# ------------------------------------------------------------------------------
if [ "$DO_GIT_PULL" = true ] && [ "$RESTART_ONLY" = false ]; then
    if [ -d "${ROOT_DIR}/.git" ]; then
        echo -e "${BLUE}--> [1/4] Pulling latest changes from Git...${NC}"
        
        # Backup backend .env before any git changes
        if [ -f "${BACKEND_DIR}/.env" ]; then
            cp "${BACKEND_DIR}/.env" "${BACKEND_DIR}/.env.backup.$(date +%s)"
        fi

        if [ "$GIT_STASH" = true ]; then
            echo "Stashing local changes..."
            git stash --include-untracked || true
        fi

        git pull || {
            echo -e "${YELLOW}[!] Git pull encountered conflicts or uncommitted local files.${NC}"
            echo -e "${YELLOW}    To overwrite local server changes with GitHub: 'git stash --include-untracked && git pull'${NC}"
            echo -e "${YELLOW}    Continuing deployment with existing local files...${NC}"
        }
    else
        echo -e "${YELLOW}--> [1/4] Not a git repository or .git missing. Skipping git pull.${NC}"
    fi
else
    echo -e "${BLUE}--> [1/4] Skipping Git pull...${NC}"
fi

# ------------------------------------------------------------------------------
# 2. Backend Setup & Dependencies
# ------------------------------------------------------------------------------
if [ "$DEPLOY_BACKEND" = true ]; then
    echo -e "${BLUE}--> [2/4] Setting up Backend (Python FastAPI)...${NC}"
    
    # Ensure uploads and backups directories exist
    mkdir -p "${BACKEND_DIR}/data/uploads" "${ROOT_DIR}/backups"

    # Virtual Environment Verification
    if [ ! -d "${VENV_DIR}" ]; then
        echo -e "${YELLOW}Virtual environment not found. Creating at ${VENV_DIR}...${NC}"
        python3 -m venv "${VENV_DIR}"
    fi

    # Activate Virtualenv
    # shellcheck source=/dev/null
    source "${VENV_DIR}/bin/activate"

    echo "Updating pip and installing backend dependencies..."
    pip install --upgrade pip --quiet
    pip install -r "${BACKEND_DIR}/requirements.txt" --quiet

    echo -e "${GREEN}✓ Backend dependencies installed successfully.${NC}"
fi

# ------------------------------------------------------------------------------
# 3. Frontend Build & Deploy to Web Root
# ------------------------------------------------------------------------------
if [ "$DEPLOY_FRONTEND" = true ]; then
    echo -e "${BLUE}--> [3/4] Building Frontend (React + Vite)...${NC}"
    
    cd "${FRONTEND_DIR}"
    
    # Check if npm is installed
    if ! command -v npm &> /dev/null; then
        echo -e "${RED}[ERROR] npm command not found! Please install Node.js/npm.${NC}"
        exit 1
    fi

    echo "Installing frontend dependencies..."
    npm install

    echo "Building production assets..."
    npm run build

    echo "Syncing dist files to web root..."
    if [ -d "${FRONTEND_DIR}/dist" ] && [ -f "${FRONTEND_DIR}/dist/index.html" ]; then
        cp -r dist/* "${ROOT_DIR}/"
        cd "${ROOT_DIR}"
        echo -e "${GREEN}✓ Frontend build and sync completed.${NC}"
    else
        echo -e "${RED}[ERROR] dist/index.html not found! Build may have failed.${NC}"
        exit 1
    fi
fi

# ------------------------------------------------------------------------------
# 4. Restart Backend Service
# ------------------------------------------------------------------------------
echo -e "${BLUE}--> [4/4] Restarting Backend Service...${NC}"

# Method A: Check PM2
if command -v pm2 &> /dev/null && pm2 list | grep -q "venner-backend"; then
    echo "Restarting via PM2 (venner-backend)..."
    pm2 restart venner-backend
# Method B: Check systemd service
elif command -v systemctl &> /dev/null && (systemctl is-active --quiet venner-hisab-backend 2>/dev/null || systemctl is-active --quiet venner-backend 2>/dev/null); then
    SERVICE_NAME="venner-hisab-backend"
    if ! systemctl is-active --quiet venner-hisab-backend 2>/dev/null; then
        SERVICE_NAME="venner-backend"
    fi
    echo "Restarting via systemd (${SERVICE_NAME})..."
    systemctl restart "${SERVICE_NAME}"
# Method C: Process management via PID file / nohup fallback
else
    echo "PM2/systemd service not active. Managing process via PID file..."
    if [ -f "${PID_FILE}" ]; then
        OLD_PID=$(cat "${PID_FILE}")
        if kill -0 "${OLD_PID}" 2>/dev/null; then
            echo "Stopping existing backend process (PID: ${OLD_PID})..."
            kill "${OLD_PID}" || true
            sleep 1
            kill -9 "${OLD_PID}" 2>/dev/null || true
        fi
        rm -f "${PID_FILE}"
    fi

    # Aggressively kill any dangling uvicorn processes or anything on port 8000
    echo "Clearing port 8000..."
    pkill -9 -f "uvicorn.*app.main:app" 2>/dev/null || true
    fuser -k -9 8000/tcp 2>/dev/null || true
    if command -v lsof &>/dev/null; then
        lsof -ti:8000 | xargs -r kill -9 2>/dev/null || true
    fi
    sleep 2

    echo "Starting FastAPI server with Uvicorn in background..."
    # shellcheck source=/dev/null
    source "${VENV_DIR}/bin/activate"
    nohup "${VENV_DIR}/bin/uvicorn" app.main:app \
        --app-dir "${BACKEND_DIR}" \
        --host 127.0.0.1 \
        --port 8000 \
        >> "${ROOT_DIR}/backend.log" 2>&1 &
    
    echo $! > "${PID_FILE}"
    echo "Backend started with PID $(cat "${PID_FILE}")"
fi

# ------------------------------------------------------------------------------
# 5. Verification & Health Check
# ------------------------------------------------------------------------------
echo "Verifying backend health..."
sleep 2

STATUS_CODE=0
for i in {1..5}; do
    if command -v curl &> /dev/null; then
        HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8000/ || echo "000")
        if [ "$HTTP_STATUS" = "200" ]; then
            STATUS_CODE=200
            break
        fi
    fi
    sleep 1
done

if [ "$STATUS_CODE" = "200" ]; then
    echo -e "${GREEN}✓ Backend is healthy and responding (HTTP 200).${NC}"
else
    echo -e "${YELLOW}[!] Warning: Backend healthcheck returned status ${HTTP_STATUS:-unknown}. Check backend.log for details.${NC}"
fi

echo ""
echo -e "${GREEN}================================================================${NC}"
echo -e "${GREEN}        🎉 Deployment Finished Successfully!                    ${NC}"
echo -e "${GREEN}================================================================${NC}"
echo -e "Web URL:   https://venner-hisab.vennerwp.com"
echo -e "API Proxy: http://127.0.0.1:8000 -> /api/"
echo ""
