// Imports
const { ButtonBuilder, ButtonStyle } = require('discord.js');
const logger = require('../logging/logger.js');
const { getParticipant } = require('../database/tables/wichtelParticipants');
const { buildWichtelModal } = require('../modals/wichtelModal.js');

// Shows the modal to change the steam data, prefilled with the saved data
module.exports = {
    data: new ButtonBuilder()
        .setCustomId('editSteamData')
        .setLabel('Daten ändern')
        .setStyle(ButtonStyle.Secondary),
    async execute(interaction) {
        logger.info(`Handling edit steam data button pressed by "${interaction.user.tag}".`);

        const participant = await getParticipant(interaction.user.id);
        await interaction.showModal(buildWichtelModal(participant));

        logger.info(`Done handling edit steam data button pressed by "${interaction.user.tag}".`);
    },
};
