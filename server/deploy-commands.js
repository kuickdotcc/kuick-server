require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('resethwid')
    .setDescription('Reset HWID binding for a license')
    .addStringOption(option =>
      option.setName('license_key')
        .setDescription('The license key to reset')
        .setRequired(true)
    ),
  new SlashCommandBuilder()
    .setName('lookup')
    .setDescription('Look up HWID binding for a license')
    .addStringOption(option =>
      option.setName('license_key')
        .setDescription('The license key to look up')
        .setRequired(true)
    )
].map(cmd => cmd.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log('Registering slash commands...');
    await rest.put(
      Routes.applicationCommands(process.env.DISCORD_CLIENT_ID),
      { body: commands }
    );
    console.log('Commands registered successfully');
  } catch (error) {
    console.error(error);
  }
})();
