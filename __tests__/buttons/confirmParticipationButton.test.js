// Imports
const { ButtonBuilder, ButtonStyle } = require('discord.js');
const confirmParticipationButton = require('../../src/buttons/confirmParticipationButton');
const { getParticipant, insertOrUpdateParticipant } = require('../../src/database/tables/wichtelParticipants');

// Mock
jest.mock('../../src/logging/logger', () => ({
    info: jest.fn(),
}));

jest.mock('../../src/database/tables/wichtelParticipants', () => ({
    getParticipant: jest.fn(),
    insertOrUpdateParticipant: jest.fn(),
}));

describe('confirmParticipationButton', () => {
    let interaction;

    beforeEach(() => {
        jest.clearAllMocks();

        interaction = {
            showModal: jest.fn(),
            update: jest.fn(),
            member: { nickname: null, user: { id: '42', username: 'TestUser' } },
            user: { id: '42', tag: 'testUser#1234' },
        };
    });

    test('should have correct properties', () => {
        expect(confirmParticipationButton.data).toBeInstanceOf(ButtonBuilder);
        expect(confirmParticipationButton.data.data.custom_id).toBe('confirmParticipation');
        expect(confirmParticipationButton.data.data.label).toBe('Ja, teilnehmen');
        expect(confirmParticipationButton.data.data.style).toBe(ButtonStyle.Success);
    });

    test('should join with the saved data', async () => {
        // Arrange
        getParticipant.mockResolvedValue({ steamName: 'SteamName', steamFriendCode: '52079950' });

        // Act
        await confirmParticipationButton.execute(interaction);

        // Assert
        expect(insertOrUpdateParticipant).toHaveBeenCalledWith({
            id: '42',
            dcName: 'TestUser',
            steamName: 'SteamName',
            steamFriendCode: '52079950',
        });
        expect(interaction.update).toHaveBeenCalledWith({
            content: 'Du bist dem Wichteln beigetreten.',
            components: [],
        });
    });

    test('should use the nickname as discord name', async () => {
        // Arrange
        interaction.member.nickname = 'Nick';
        getParticipant.mockResolvedValue({ steamName: 'SteamName', steamFriendCode: '52079950' });

        // Act
        await confirmParticipationButton.execute(interaction);

        // Assert
        expect(insertOrUpdateParticipant).toHaveBeenCalledWith(expect.objectContaining({ dcName: 'Nick' }));
    });

    test('should ask for the data again if it is not saved anymore', async () => {
        // Arrange
        getParticipant.mockResolvedValue(null);

        // Act
        await confirmParticipationButton.execute(interaction);

        // Assert
        expect(insertOrUpdateParticipant).not.toHaveBeenCalled();
        expect(interaction.update).not.toHaveBeenCalled();
        expect(interaction.showModal).toHaveBeenCalled();
    });

    test('should ask for the data if there is no member', async () => {
        // Arrange
        interaction.member = null;
        getParticipant.mockResolvedValue({ steamName: 'SteamName', steamFriendCode: '52079950' });

        // Act
        await confirmParticipationButton.execute(interaction);

        // Assert
        expect(insertOrUpdateParticipant).not.toHaveBeenCalled();
        expect(interaction.showModal).toHaveBeenCalled();
    });
});
