// Imports
const { ButtonBuilder, ButtonStyle } = require('discord.js');
const logger = require('../logging/logger.js');
const { getParticipant, insertOrUpdateParticipant } = require('../database/tables/wichtelParticipants');
const { buildWichtelModal } = require('../modals/wichtelModal.js');

// Joins the wichteln with the steam data that is already saved
module.exports = {
    data: new ButtonBuilder()
        .setCustomId('confirmParticipation')
        .setLabel('Ja, teilnehmen')
        .setStyle(ButtonStyle.Success),
    async execute(interaction) {
        logger.info(`Handling confirm participation button pressed by "${interaction.user.tag}".`);

        const member = interaction.member;
        const participant = await getParticipant(interaction.user.id);

        if (!member || !participant) {
            // The saved data is gone, so it has to be entered again
            await interaction.showModal(buildWichtelModal(participant));
            return;
        }

        await insertOrUpdateParticipant({
            id: member.user.id,
            dcName: member.nickname ? member.nickname : member.user.username,
            steamName: participant.steamName,
            steamFriendCode: participant.steamFriendCode,
        });

        await interaction.update({ content: 'Du bist dem Wichteln beigetreten.', components: [] });

        logger.info(`Done handling confirm participation button pressed by "${interaction.user.tag}".`);
    },
};
