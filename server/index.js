require('dotenv').config();
const express = require('express');
const Database = require('better-sqlite3');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { Client, GatewayIntentBits, SlashCommandBuilder, REST, Routes } = require('discord.js');

const app = express();
app.use(express.json());

const dbPath = process.env.DB_PATH || path.join(__dirname, 'licenses.db');
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS bindings (
    license_key TEXT PRIMARY KEY,
    hwid TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )
`);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

const API_SECRET = process.env.API_SECRET || 'default_secret_change_me';

function requireAuth(req, res, next) {
  const auth = req.headers['x-api-secret'];
  if (auth !== API_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

app.post('/api/check', requireAuth, (req, res) => {
  const { license_key, hwid } = req.body;
  if (!license_key || !hwid) {
    return res.status(400).json({ error: 'Missing license_key or hwid' });
  }

  const row = db.prepare('SELECT * FROM bindings WHERE license_key = ?').get(license_key);

  if (!row) {
    return res.json({ bound: false, allowed: true });
  }

  if (row.hwid === hwid) {
    return res.json({ bound: true, allowed: true });
  }

  return res.json({ bound: true, allowed: false, bound_hwid: row.hwid });
});

app.post('/api/bind', requireAuth, (req, res) => {
  const { license_key, hwid } = req.body;
  if (!license_key || !hwid) {
    return res.status(400).json({ error: 'Missing license_key or hwid' });
  }

  const existing = db.prepare('SELECT * FROM bindings WHERE license_key = ?').get(license_key);

  if (existing) {
    if (existing.hwid === hwid) {
      return res.json({ success: true, message: 'Already bound to this machine' });
    }
    return res.json({ success: false, message: 'License already bound to another machine' });
  }

  db.prepare('INSERT INTO bindings (license_key, hwid) VALUES (?, ?)').run(license_key, hwid);
  return res.json({ success: true, message: 'License bound successfully' });
});

app.post('/api/reset', requireAuth, (req, res) => {
  const { license_key } = req.body;
  if (!license_key) {
    return res.status(400).json({ error: 'Missing license_key' });
  }

  const result = db.prepare('DELETE FROM bindings WHERE license_key = ?').run(license_key);

  if (result.changes > 0) {
    return res.json({ success: true, message: 'HWID reset successfully' });
  }
  return res.json({ success: false, message: 'No binding found for this license' });
});

app.get('/api/lookup/:license_key', requireAuth, (req, res) => {
  const { license_key } = req.params;
  const row = db.prepare('SELECT * FROM bindings WHERE license_key = ?').get(license_key);

  if (!row) {
    return res.json({ found: false });
  }

  return res.json({ found: true, hwid: row.hwid, created_at: row.created_at, updated_at: row.updated_at });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Discord Bot
const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

client.once('ready', () => {
  console.log(`Discord bot logged in as ${client.user.tag}`);
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'resethwid') {
    const staffRoleId = process.env.STAFF_ROLE_ID;
    if (staffRoleId && !interaction.member.roles.cache.has(staffRoleId)) {
      return interaction.reply({ content: 'You do not have permission to use this command.', ephemeral: true });
    }

    const licenseKey = interaction.options.getString('license_key');

    try {
      const result = db.prepare('DELETE FROM bindings WHERE license_key = ?').run(licenseKey);

      if (result.changes > 0) {
        await interaction.reply(`HWID reset for license \`${licenseKey}\`. The license can now be used on a new machine.`);
      } else {
        await interaction.reply(`No HWID binding found for license \`${licenseKey}\`.`);
      }
    } catch (err) {
      await interaction.reply({ content: 'An error occurred.', ephemeral: true });
    }
  }

  if (interaction.commandName === 'lookup') {
    const staffRoleId = process.env.STAFF_ROLE_ID;
    if (staffRoleId && !interaction.member.roles.cache.has(staffRoleId)) {
      return interaction.reply({ content: 'You do not have permission to use this command.', ephemeral: true });
    }

    const licenseKey = interaction.options.getString('license_key');
    const row = db.prepare('SELECT * FROM bindings WHERE license_key = ?').get(licenseKey);

    if (!row) {
      await interaction.reply(`No binding found for license \`${licenseKey}\`.`);
    } else {
      await interaction.reply(
        `**License:** \`${row.license_key}\`\n` +
        `**HWID:** \`${row.hwid}\`\n` +
        `**Bound at:** ${row.created_at}`
      );
    }
  }
});

const token = process.env.DISCORD_TOKEN;
if (token) {
  client.login(token);
} else {
  console.log('No DISCORD_TOKEN set, bot not started');
}
