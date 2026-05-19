{
  "name": "fc26-discord-bot",
  "version": "1.0.0",
  "description": "Bot Discord pour les tournois FC26",
  "main": "src/index.js",
  "type": "module",
  "scripts": {
    "start": "node src/index.js",
    "dev": "node --watch src/index.js",
    "deploy-commands": "node src/deploy-commands.js"
  },
  "dependencies": {
    "@supabase/supabase-js": "^2.106.0",
    "discord.js": "^14.14.1",
    "dotenv": "^16.3.1"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
