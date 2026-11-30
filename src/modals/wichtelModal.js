// Imports
const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, MessageFlags } = require('discord.js');
const logger = require('../logging/logger');
const { insertOrUpdateParticipant } = require('../database/tables/wichtelParticipants');
const {
    isValidFriendCode, isValidSteamName, MAX_FRIEND_CODE_LENGTH, MAX_STEAM_NAME_LENGTH,
} = require('../util/steam');

/**
 * Builds the modal to enter the steam data.
 *
 * @param {Object} [participant] - Already saved data of the user, used to prefill the inputs.
 * @param {string} [participant.steamName] - The saved steam name.
 * @param {string|number} [participant.steamFriendCode] - The saved steam friend code.
 * @return {ModalBuilder} The modal.
 */
function buildWichtelModal(participant) {
    const steamName = new TextInputBuilder()
        .setCustomId('steamName')
        .setLabel('Steam Name')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(MAX_STEAM_NAME_LENGTH)
        .setRequired(true);
    const steamFriendCode = new TextInputBuilder()
        .setCustomId('steamFriendCode')
        .setLabel('Steam Freundes-Code (nur Zahlen)')
        .setPlaceholder('z.B. 52079950')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(MAX_FRIEND_CODE_LENGTH)
        .setRequired(true);

    if (participant?.steamName) {
        steamName.setValue(String(participant.steamName).slice(0, MAX_STEAM_NAME_LENGTH));
    }
    if (participant?.steamFriendCode) {
        steamFriendCode.setValue(String(participant.steamFriendCode).slice(0, MAX_FRIEND_CODE_LENGTH));
    }

    return new ModalBuilder()
        .setCustomId('steamData')
        .setTitle('Steam-Daten')
        .addComponents(
            new ActionRowBuilder().addComponents(steamName),
            new ActionRowBuilder().addComponents(steamFriendCode),
        );
}

// Adds current user to the participants with the steam data
module.exports = {
    data: buildWichtelModal(),
    buildWichtelModal,
    async execute(interaction) {
        logger.info(`Handling wichtel modal submission by "${interaction.user.tag}".`);

        const member = interaction.member;

        if (member) {
            const steamName = interaction.fields.getTextInputValue('steamName').trim();
            const steamFriendCode = interaction.fields.getTextInputValue('steamFriendCode').trim();

            logger.debug(`Got following data: user: ${member.user.tag}, steamName: ${steamName} `
                + `steamFriendCode: ${steamFriendCode}`, __filename);

            if (!isValidSteamName(steamName)) {
                logger.info(`"${interaction.user.tag}" entered an invalid steam name.`);
                await interaction.reply({
                    content: `Der Steam-Name ist ungültig. Er muss zwischen 1 und ${MAX_STEAM_NAME_LENGTH} `
                        + 'Zeichen lang sein.',
                    flags: MessageFlags.Ephemeral,
                });
                return;
            }

            if (!isValidFriendCode(steamFriendCode)) {
                logger.info(`"${interaction.user.tag}" entered an invalid steam friend code.`);
                await interaction.reply({
                    content: 'Der Freundes-Code ist ungültig. Du findest ihn in Steam unter '
                        + '*Freunde → Freund hinzufügen*. Er besteht nur aus Zahlen (z.B. `52079950`).',
                    flags: MessageFlags.Ephemeral,
                });
                return;
            }

            // Create a JSON object of participant
            const participant = {
                id: member.user.id,
                dcName: member.nickname ? member.nickname : member.user.username,
                steamName,
                steamFriendCode,
            };

            // Add participant to the file
            await insertOrUpdateParticipant(participant);

            await interaction.reply({ content: 'Du bist dem Wichteln beigetreten.', flags: MessageFlags.Ephemeral });

            logger.info(`Done handling wichtel modal submission by "${interaction.user.tag}".`);
        }
    },
};
