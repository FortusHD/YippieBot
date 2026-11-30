// Imports
const { ButtonBuilder, ButtonStyle } = require('discord.js');
const editSteamDataButton = require('../../src/buttons/editSteamDataButton');
const { getParticipant } = require('../../src/database/tables/wichtelParticipants');

// Mock
jest.mock('../../src/logging/logger', () => ({
    info: jest.fn(),
}));

jest.mock('../../src/database/tables/wichtelParticipants', () => ({
    getParticipant: jest.fn(),
}));

describe('editSteamDataButton', () => {
    let interaction;

    beforeEach(() => {
        jest.clearAllMocks();

        interaction = {
            showModal: jest.fn(),
            user: { id: '42', tag: 'testUser#1234' },
        };
    });

    test('should have correct properties', () => {
        expect(editSteamDataButton.data).toBeInstanceOf(ButtonBuilder);
        expect(editSteamDataButton.data.data.custom_id).toBe('editSteamData');
        expect(editSteamDataButton.data.data.label).toBe('Daten ändern');
        expect(editSteamDataButton.data.data.style).toBe(ButtonStyle.Secondary);
    });

    test('should show the modal prefilled with the saved data', async () => {
        // Arrange
        getParticipant.mockResolvedValue({ steamName: 'SteamName', steamFriendCode: '52079950' });

        // Act
        await editSteamDataButton.execute(interaction);

        // Assert
        expect(getParticipant).toHaveBeenCalledWith('42');
        const modal = interaction.showModal.mock.calls[0][0].toJSON();
        const inputs = modal.components.map(row => row.components[0]);
        expect(inputs.map(input => input.value)).toEqual(['SteamName', '52079950']);
    });

    test('should show an empty modal if no data is saved', async () => {
        // Arrange
        getParticipant.mockResolvedValue(null);

        // Act
        await editSteamDataButton.execute(interaction);

        // Assert
        const modal = interaction.showModal.mock.calls[0][0].toJSON();
        const inputs = modal.components.map(row => row.components[0]);
        expect(inputs.map(input => input.value)).toEqual([undefined, undefined]);
    });
});
