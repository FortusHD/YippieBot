// Imports
const logger = require('../../../src/logging/logger');
const trackError = require('../../../src/riffy/track/trackError');

jest.mock('../../../src/logging/logger', () => ({
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
}));

describe('trackErrorListener', () => {
    let mockDisconnect;
    let mockPlayer;
    let mockTrack;
    let mockPayload;

    // Setup
    const setupPlayer = (queueSize = 1, isRunning = true, isWell = true) => {
        return {
            stop: jest.fn(),
            disconnect: isWell ? jest.fn().mockResolvedValue(mockDisconnect) : undefined,
            queue: isRunning ? { size: queueSize } : null,
        };
    };

    const assertLoggerCalls = (warnMessage, infoMessage = null, errorMessage = null) => {
        expect(logger.warn).toHaveBeenCalledWith(warnMessage);
        if (infoMessage) {
            expect(logger.info).toHaveBeenCalledWith(infoMessage);
        } else {
            expect(logger.info).not.toHaveBeenCalled();
        }
        if (errorMessage) {
            expect(logger.error).toHaveBeenCalledWith(errorMessage);
        } else {
            expect(logger.error).not.toHaveBeenCalled();
        }
    };

    beforeEach(() => {
        jest.clearAllMocks();
        mockDisconnect = {
            destroy: jest.fn().mockResolvedValue(true),
        };
        mockTrack = { name: 'Test Song' };
        mockPayload = 'Invalid encoding';
    });

    test('should have required properties', () => {
        // Assert
        expect(trackError).toHaveProperty('name', 'trackError');
        expect(trackError).toHaveProperty('execute');
        expect(typeof trackError.execute).toBe('function');
    });

    test.each([
        [1, 'Invalid encoding', '[RIFFY] Error while playing track "Test Song": Invalid encoding'],
        [0, 'No results', '[RIFFY] Error while playing track "Unknown Title": No results'],
    ])(
        'should handle failure with track name or empty title (queue size: %p)',
        async (queueSize, payload, expectedWarn) => {
            // Arrange
            mockPlayer = setupPlayer(queueSize);
            mockTrack.name = queueSize > 0 ? 'Test Song' : undefined;
            mockPayload = payload;

            // Act
            await trackError.execute(mockPlayer, mockTrack, mockPayload);

            // Assert
            assertLoggerCalls(expectedWarn,
                queueSize > 0 && '[RIFFY] Attempting to recover by skipping to the next track.');
            if (queueSize > 0) {
                expect(mockPlayer.stop).toHaveBeenCalled();
            } else {
                expect(mockPlayer.stop).not.toHaveBeenCalled();
            }
        },
    );

    test('should log exception details and track URI from a Lavalink payload', async () => {
        // Arrange
        mockPlayer = setupPlayer(0);
        mockTrack = { info: { title: 'Vendetta', uri: 'https://youtu.be/abc' } };
        mockPayload = {
            exception: {
                message: 'Something went wrong',
                severity: 'suspicious',
                cause: 'AllClientsFailedException: All clients failed',
            },
        };

        // Act
        await trackError.execute(mockPlayer, mockTrack, mockPayload);

        // Assert
        expect(logger.warn).toHaveBeenCalledWith(
            '[RIFFY] Error while playing track "Vendetta" (https://youtu.be/abc): ' +
            'Something went wrong (severity: suspicious) | Cause: AllClientsFailedException: All clients failed',
        );
    });

    describe('formatPayload', () => {
        test.each([
            [null, 'Unknown error'],
            [undefined, 'Unknown error'],
            ['plain text', 'plain text'],
            [{ message: 'top level' }, 'top level'],
            [{ exception: { cause: 'only cause' } }, 'Unknown error | Cause: only cause'],
            [{ foo: 'bar' }, '{"foo":"bar"}'],
        ])('should format %p as %p', (payload, expected) => {
            expect(trackError.formatPayload(payload)).toBe(expected);
        });

        test('should strip stack frames and skip a cause that repeats the message', () => {
            const result = trackError.formatPayload({
                exception: {
                    message: 'All clients failed.\n\nClient [A] failed: boom\n\tat foo(B.java:1)\n    at baz(Q.java:2)',
                    severity: 'suspicious',
                    cause: 'dev.lavalink.AllFailedException: All clients failed.\n\nClient [A] failed: boom\n\tat foo',
                },
            });
            expect(result).toBe('All clients failed.\nClient [A] failed: boom (severity: suspicious)');
        });

        test('should keep a cause that differs from the message', () => {
            const result = trackError.formatPayload({
                exception: { message: 'Load failed', cause: 'java.io.IOException: Connection reset' },
            });
            expect(result).toBe('Load failed | Cause: java.io.IOException: Connection reset');
        });

        test('should truncate very long causes', () => {
            const result = trackError.formatPayload({ exception: { message: 'm', cause: 'x'.repeat(600) } });
            expect(result).toBe(`m | Cause: ${'x'.repeat(500)}...`);
        });

        test('should fall back to String() for non-serializable payloads', () => {
            const circular = {};
            circular.self = circular;
            expect(trackError.formatPayload(circular)).toBe('[object Object]');
        });
    });

    test('should not try to recover if player is not running', async () => {
        // Arrange
        mockPlayer = setupPlayer(1, false);

        // Act
        await trackError.execute(mockPlayer, mockTrack, mockPayload);

        // Assert
        assertLoggerCalls(
            '[RIFFY] Error while playing track "Test Song": Invalid encoding',
        );
        expect(mockPlayer.stop).not.toHaveBeenCalled();
    });

    test('should try to disconnect when recovery fails', async () => {
        // Arrange
        mockPlayer = setupPlayer();
        mockPlayer.stop.mockImplementation(() => {
            throw new Error('Some error');
        });

        // Act
        await trackError.execute(mockPlayer, mockTrack, mockPayload);

        // Assert
        assertLoggerCalls(
            '[RIFFY] Error while playing track "Test Song": Invalid encoding',
            '[RIFFY] Attempting to recover by skipping to the next track.',
            '[RIFFY] Failed to recover from track error: Some error',
        );
        expect(mockPlayer.disconnect).toHaveBeenCalled();
        expect(mockDisconnect.destroy).toHaveBeenCalled();
        expect(logger.info).toHaveBeenCalledWith('[RIFFY] Player reset due to unrecoverable error.');
    });

    test('should not try to disconnect when recovery fails and player is not well', async () => {
        // Arrange
        mockPlayer = setupPlayer(1, true, false);
        mockPlayer.stop.mockImplementation(() => {
            throw new Error('Some error');
        });
        mockPlayer.disconnect = undefined;

        // Act
        await trackError.execute(mockPlayer, mockTrack, mockPayload);

        // Assert
        assertLoggerCalls(
            '[RIFFY] Error while playing track "Test Song": Invalid encoding',
            '[RIFFY] Attempting to recover by skipping to the next track.',
            '[RIFFY] Failed to recover from track error: Some error',
        );
        expect(mockDisconnect.destroy).not.toHaveBeenCalled();
    });

    test('should handle error while disconnecting', async () => {
        // Arrange
        mockPlayer = setupPlayer();
        mockPlayer.stop.mockImplementation(() => {
            throw new Error('Some error');
        });
        mockPlayer.disconnect.mockImplementation(() => {
            throw new Error('Some other error');
        });

        // Act
        await trackError.execute(mockPlayer, mockTrack, mockPayload);

        // Assert
        assertLoggerCalls(
            '[RIFFY] Error while playing track "Test Song": Invalid encoding',
            '[RIFFY] Attempting to recover by skipping to the next track.',
            '[RIFFY] Failed to reset player: Some other error',
        );
        expect(mockDisconnect.destroy).not.toHaveBeenCalled();
    });

    test.each([
        [null, '[RIFFY] Error while playing track "Test Song": Invalid encoding', false],
        [undefined, '[RIFFY] Error while playing track "Test Song": Invalid encoding', false],
    ])(
        'should not try to destroy when disconnect is invalid',
        async (disconnectValue, expectedWarn, shouldDestroy) => {
            // Arrange
            mockPlayer = setupPlayer();
            mockPlayer.stop.mockImplementation(() => {
                throw new Error('Some error');
            });
            mockPlayer.disconnect = jest.fn().mockResolvedValue(disconnectValue);

            // Act
            await trackError.execute(mockPlayer, mockTrack, mockPayload);

            // Assert
            assertLoggerCalls(
                expectedWarn,
                '[RIFFY] Attempting to recover by skipping to the next track.',
                '[RIFFY] Failed to recover from track error: Some error',
            );
            if (shouldDestroy) {
                expect(mockDisconnect.destroy).toHaveBeenCalled();
            } else {
                expect(mockDisconnect.destroy).not.toHaveBeenCalled();
            }
        },
    );
});