// PM2 Process Manager Configuration for Venner-Hisab Backend
module.exports = {
  apps: [
    {
      name: "venner-backend",
      cwd: "./backend",
      script: "./venv/bin/uvicorn",
      args: "app.main:app --host 127.0.0.1 --port 8000 --workers 2",
      interpreter: "none",
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
      env: {
        NODE_ENV: "production",
        PYTHONUNBUFFERED: "1"
      },
      error_file: "../logs/backend-error.log",
      out_file: "../logs/backend-out.log",
      time: true
    }
  ]
};

