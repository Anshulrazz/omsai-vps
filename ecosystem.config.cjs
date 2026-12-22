module.exports = {
  apps: [
    {
      name: "omsai-institute",
      script: "node_modules/.bin/next",
      args: "start -p 3010 -H 127.0.0.1",
      cwd: "/var/www/omsai-institute",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
      error_file: "/var/log/pm2/omsai-error.log",
      out_file: "/var/log/pm2/omsai-out.log",
      merge_logs: true,
      time: true,
    },
  ],
};
