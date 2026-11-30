// Imports
const { ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const participateButton = require('../../src/buttons/participateButton');
const logger = require('../../src/logging/logger');
const wichtelModal = require('../../src/modals/wichtelModal');
const { getParticipant } = require('../../src/database/tables/wichtelParticipants');

// Mock
jest.mock('../../src/logging/logger', () => ({
    info: jest.fn(),
}));

jest.mock('../../src/database/tables/wichtelParticipants', () => ({
    getParticipant: jest.fn(),
}));

jest.mock('../../src/modals/wichtelModal', () => ({
    data: {
        customId: 'steamData',
        title: 'Steam-Daten',
    },
}));

describe('participateButton', () => {
    let interaction;
    const savedData = { id: '42', steamName: 'Steam`Name', steamFriendCode: '52079950' };

    // Setup
    beforeEach(() => {
        jest.clearAllMocks();

        interaction = {
            showModal: jest.fn(),
            reply: jest.fn(),
            user: {
                id: '42',
                tag: 'testUser#1234',
            },
        };
    });

    test('should have correct properties', () => {
        expect(participateButton.data).toBeInstanceOf(ButtonBuilder);
        expect(participateButton.data.data.custom_id).toBe('participate');
        expect(participateButton.data.data.label).toBe('Teilnehmen');
        expect(participateButton.data.data.style).toBe(ButtonStyle.Primary);
    });

    describe('execute', () => {
        test('should show the empty wichtel modal for a new participant', async () => {
            // Arrange
            getParticipant.mockResolvedValue(null);

            // Act
            await participateButton.execute(interaction);

            // Assert
            expect(getParticipant).toHaveBeenCalledWith('42');
            expect(interaction.showModal).toHaveBeenCalledWith(wichtelModal.data);
            expect(interaction.reply).not.toHaveBeenCalled();
        });

        test('should ask to confirm the saved data of a returning participant', async () => {
            // Arrange
            getParticipant.mockResolvedValue({ ...savedData, participates: 0 });

            // Act
            await participateButton.execute(interaction);

            // Assert
            expect(interaction.showModal).not.toHaveBeenCalled();
            const reply = interaction.reply.mock.calls[0][0];
            expect(reply.flags).toBe(MessageFlags.Ephemeral);
            expect(reply.content).toContain('Stimmen diese Daten noch?');
            expect(reply.content).toContain('`SteamName`');
            expect(reply.content).toContain('`52079950`');
            const buttons = reply.components[0].components.map(button => button.data.custom_id);
            expect(buttons).toEqual(['confirmParticipation', 'editSteamData']);
        });

        test('should tell a participant that they already participate and offer to change the data', async () => {
            // Arrange
            getParticipant.mockResolvedValue({ ...savedData, participates: 1 });

            // Act
            await participateButton.execute(interaction);

            // Assert
            expect(interaction.showModal).not.toHaveBeenCalled();
            const reply = interaction.reply.mock.calls[0][0];
            expect(reply.flags).toBe(MessageFlags.Ephemeral);
            expect(reply.content).toContain('Du nimmst bereits am Wichteln teil');
            expect(reply.content).toContain('`52079950`');
            const buttons = reply.components[0].components.map(button => button.data.custom_id);
            expect(buttons).toEqual(['editSteamData']);
        });

        test('should log execution start and end', async () => {
            // Arrange
            getParticipant.mockResolvedValue(null);

            // Act
            await participateButton.execute(interaction);

            // Assert
            expect(logger.info).toHaveBeenCalledTimes(2);
            expect(logger.info).toHaveBeenNthCalledWith(
                1,
                'Handling participate button pressed by "testUser#1234".',
            );
            expect(logger.info).toHaveBeenNthCalledWith(
                2,
                'Done handling participate button pressed by "testUser#1234".',
            );
        });

        test('should handle modal display errors', async () => {
            // Arrange
            getParticipant.mockResolvedValue(null);
            interaction.showModal.mockRejectedValue(new Error('Failed to show modal'));

            // Assert
            await expect(participateButton.execute(interaction)).rejects.toThrow('Failed to show modal');
        });
    });

});
