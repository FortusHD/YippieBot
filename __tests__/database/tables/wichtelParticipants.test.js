// Imports
const { getConnection } = require('../../../src/database/database');
const logger = require('../../../src/logging/logger');
const wichtelParticipants = require('../../../src/database/tables/wichtelParticipants');

// Mocks
jest.mock('../../../src/logging/logger', () => ({
    debug: jest.fn(),
    error: jest.fn(),
}));

jest.mock('../../../src/database/database', () => ({
    getConnection: jest.fn(),
}));

describe('wichtelParticipants', () => {
    describe('functions', () => {
        // Setup
        beforeEach(() => {
            jest.clearAllMocks();
        });

        describe('getParticipants', () => {
            test('should return participants that participate', async () => {
                // Arrange
                const participants = [
                    {
                        id: '123',
                        dcName: 'DC1',
                        steamName: 'Steam1',
                        steamFriendCode: '123456',
                        participates: true,
                    },
                    {
                        id: '456',
                        dcName: 'DC2',
                        steamName: 'Steam2',
                        steamFriendCode: '456789',
                        participates: true,
                    },
                ];
                const mockConnection = {
                    query: jest.fn().mockResolvedValue([participants]),
                    release: jest.fn(),
                };
                getConnection.mockResolvedValue(mockConnection);

                // Act
                const result = await wichtelParticipants.getParticipants();

                // Assert
                expect(getConnection).toHaveBeenCalled();
                expect(mockConnection.query).toHaveBeenCalledWith(
                    'SELECT * FROM wichtel_participants WHERE participates = TRUE',
                );
                expect(result).toEqual(participants);
                expect(mockConnection.release).toHaveBeenCalled();
            });

            test('should return empty list, when no participants were found', async () => {
                // Arrange
                const mockConnection = {
                    query: jest.fn().mockResolvedValue([[]]),
                    release: jest.fn(),
                };
                getConnection.mockResolvedValue(mockConnection);

                // Act
                const result = await wichtelParticipants.getParticipants();

                // Assert
                expect(getConnection).toHaveBeenCalled();
                expect(mockConnection.query).toHaveBeenCalledWith(
                    'SELECT * FROM wichtel_participants WHERE participates = TRUE',
                );
                expect(result).toEqual([]);
                expect(mockConnection.release).toHaveBeenCalled();
            });

            test('should handle error during query', async () => {
                // Arrange
                const mockConnection = {
                    query: jest.fn().mockRejectedValue(new Error('Error while querying database.')),
                    release: jest.fn(),
                };
                getConnection.mockResolvedValue(mockConnection);

                // Act
                const result = await wichtelParticipants.getParticipants();

                // Assert
                expect(getConnection).toHaveBeenCalled();
                expect(mockConnection.query).toHaveBeenCalledWith(
                    'SELECT * FROM wichtel_participants WHERE participates = TRUE',
                );
                expect(result).toEqual([]);
                expect(logger.error).toHaveBeenCalledWith(
                    expect.stringContaining('Error while querying database.'),
                    expect.stringContaining('wichtelParticipants.js'),
                );
                expect(mockConnection.release).toHaveBeenCalled();
            });

            test('should not release connection when connection is no longer active', async () => {
                // Arrange
                const mockConnection = null;
                getConnection.mockResolvedValue(mockConnection);

                // Act
                const result = await wichtelParticipants.getParticipants();

                // Assert
                expect(getConnection).toHaveBeenCalled();
                expect(result).toEqual([]);
                expect(logger.error).toHaveBeenCalledWith(
                    expect.stringContaining('Cannot read properties of null'),
                    expect.stringContaining('wichtelParticipants.js'),
                );
            });
        });

        describe('getParticipant', () => {
            test('should return the participant with the given id', async () => {
                // Arrange
                const participant = { id: '123', steamName: 'Steam1', steamFriendCode: '123456', participates: 0 };
                const mockConnection = {
                    query: jest.fn().mockResolvedValue([[participant]]),
                    release: jest.fn(),
                };
                getConnection.mockResolvedValue(mockConnection);

                // Act
                const result = await wichtelParticipants.getParticipant('123');

                // Assert
                expect(mockConnection.query).toHaveBeenCalledWith(
                    'SELECT * FROM wichtel_participants WHERE id = ?',
                    ['123'],
                );
                expect(result).toEqual(participant);
                expect(mockConnection.release).toHaveBeenCalled();
            });

            test('should return null if there is no participant', async () => {
                // Arrange
                const mockConnection = {
                    query: jest.fn().mockResolvedValue([[]]),
                    release: jest.fn(),
                };
                getConnection.mockResolvedValue(mockConnection);

                // Act
                const result = await wichtelParticipants.getParticipant('123');

                // Assert
                expect(result).toBeNull();
                expect(mockConnection.release).toHaveBeenCalled();
            });

            test('should return null on error', async () => {
                // Arrange
                const mockConnection = {
                    query: jest.fn().mockRejectedValue(new Error('Error while querying database.')),
                    release: jest.fn(),
                };
                getConnection.mockResolvedValue(mockConnection);

                // Act
                const result = await wichtelParticipants.getParticipant('123');

                // Assert
                expect(result).toBeNull();
                expect(logger.error).toHaveBeenCalled();
                expect(mockConnection.release).toHaveBeenCalled();
            });
        });

        describe('insertOrUpdateParticipant', () => {
            test('should insert participant', async () => {
                // Arrange
                const participant = {
                    id: '123',
                    dcName: 'DC1',
                    steamName: 'Steam1',
                    steamFriendCode: '123456',
                };

                const mockConnection = {
                    query: jest.fn().mockResolvedValue(),
                    release: jest.fn(),
                };
                getConnection.mockResolvedValue(mockConnection);

                // Act
                await wichtelParticipants.insertOrUpdateParticipant(participant);

                // Assert
                expect(getConnection).toHaveBeenCalled();
                expect(mockConnection.query).toHaveBeenCalledWith(
                    expect.any(String),
                    ['123', 'DC1', 'Steam1', '123456', true, 'DC1', 'Steam1', '123456', true],
                );
                expect(mockConnection.release).toHaveBeenCalled();
            });

            test('should handle error during query', async () => {
                // Arrange
                const participant = {
                    id: '123',
                    dcName: 'DC1',
                    steamName: 'Steam1',
                    steamFriendCode: '123456',
                };

                const mockConnection = {
                    query: jest.fn().mockRejectedValue(new Error('Error while querying database.')),
                    release: jest.fn(),
                };
                getConnection.mockResolvedValue(mockConnection);

                // Act
                await wichtelParticipants.insertOrUpdateParticipant(participant);

                // Assert
                expect(getConnection).toHaveBeenCalled();
                expect(mockConnection.query).toHaveBeenCalledWith(
                    expect.any(String),
                    ['123', 'DC1', 'Steam1', '123456', true, 'DC1', 'Steam1', '123456', true],
                );
                expect(logger.error).toHaveBeenCalledWith(
                    expect.stringContaining('Error while querying database.'),
                    expect.stringContaining('wichtelParticipants.js'),
                );
                expect(mockConnection.release).toHaveBeenCalled();
            });

            test('should not release connection when connection is no longer active', async () => {
                // Arrange
                const participant = {
                    id: '123',
                    dcName: 'DC1',
                    steamName: 'Steam1',
                    steamFriendCode: '123456',
                };

                const mockConnection = null;
                getConnection.mockResolvedValue(mockConnection);

                // Act
                await wichtelParticipants.insertOrUpdateParticipant(participant);

                // Assert
                expect(getConnection).toHaveBeenCalled();
                expect(logger.error).toHaveBeenCalledWith(
                    expect.stringContaining('Cannot read properties of null'),
                    expect.stringContaining('wichtelParticipants.js'),
                );
            });
        });

        describe('resetParticipants', () => {
            test('should insert participant', async () => {
                // Arrange
                const mockConnection = {
                    query: jest.fn().mockResolvedValue(),
                    release: jest.fn(),
                };
                getConnection.mockResolvedValue(mockConnection);

                // Act
                await wichtelParticipants.resetParticipants();

                // Assert
                expect(getConnection).toHaveBeenCalled();
                expect(mockConnection.query).toHaveBeenCalledWith(
                    'UPDATE wichtel_participants SET participates = FALSE',
                );
                expect(mockConnection.release).toHaveBeenCalled();
            });

            test('should handle error during query', async () => {
                // Arrange
                const mockConnection = {
                    query: jest.fn().mockRejectedValue(new Error('Error while querying database.')),
                    release: jest.fn(),
                };
                getConnection.mockResolvedValue(mockConnection);

                // Act
                await wichtelParticipants.resetParticipants();

                // Assert
                expect(getConnection).toHaveBeenCalled();
                expect(mockConnection.query).toHaveBeenCalledWith(
                    'UPDATE wichtel_participants SET participates = FALSE',
                );
                expect(logger.error).toHaveBeenCalledWith(
                    expect.stringContaining('Error while querying database.'),
                    expect.stringContaining('wichtelParticipants.js'),
                );
                expect(mockConnection.release).toHaveBeenCalled();
            });

            test('should not release connection when connection is no longer active', async () => {
                // Arrange
                const mockConnection = null;
                getConnection.mockResolvedValue(mockConnection);

                // Act
                await wichtelParticipants.resetParticipants();

                // Assert
                expect(getConnection).toHaveBeenCalled();
                expect(logger.error).toHaveBeenCalledWith(
                    expect.stringContaining('Cannot read properties of null'),
                    expect.stringContaining('wichtelParticipants.js'),
                );
            });
        });
    });
});