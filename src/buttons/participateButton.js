// Imports
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const wichtelModal = require('../modals/wichtelModal.js');
const confirmParticipationButton = require('./confirmParticipationButton.js');
const editSteamDataButton = require('./editSteamDataButton.js');
const logger = require('../logging/logger.js');
const { getParticipant } = require('../database/tables/wichtelParticipants');
const { sanitizeCodeSpan } = require('../util/message');

/**
 * Describes the saved steam data of a participant.
 *
 * @param {Object} participant - The participant record.
 * @return {string} The steam name and friend code as text.
 */
function describeData(participant) {
    return `- Steam-Name: \`${sanitizeCodeSpan(participant.steamName)}\`\n`
        + `- Freundes-Code: \`${sanitizeCodeSpan(participant.steamFriendCode)}\``;
}

// Starts the participating progress: asks for the steam data, or confirms the already saved data
module.exports = {
    data: new ButtonBuilder()
        .setCustomId('participate')
        .setLabel('Teilnehmen')
        .setStyle(ButtonStyle.Primary),
    async execute(interaction) {
        logger.info(`Handling participate button pressed by "${interaction.user.tag}".`);

        const participant = await getParticipant(interaction.user.id);

        if (!participant) {
            // New participant: the steam data has to be entered
            await interaction.showModal(wichtelModal.data);
        } else if (participant.participates) {
            await interaction.reply({
                content: 'Du nimmst bereits am Wichteln teil. Deine Daten:\n'
                    + `${describeData(participant)}\n`
                    + 'Wenn sich etwas geändert hat, kannst du deine Daten hier ändern.',
                components: [new ActionRowBuilder().addComponents(editSteamDataButton.data)],
                flags: MessageFlags.Ephemeral,
            });
        } else {
            await interaction.reply({
                content: 'Für das Wichteln sind noch Daten von dir gespeichert:\n'
                    + `${describeData(participant)}\n`
                    + 'Stimmen diese Daten noch?',
                components: [new ActionRowBuilder().addComponents(
                    confirmParticipationButton.data,
                    editSteamDataButton.data,
                )],
                flags: MessageFlags.Ephemeral,
            });
        }

        logger.info(`Done handling participate button pressed by "${interaction.user.tag}".`);
    },
};
