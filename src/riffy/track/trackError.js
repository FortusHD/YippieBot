const logger = require('../../logging/logger');

const MAX_CAUSE_LENGTH = 500;

/**
 * Removes Java stack frames ("    at foo.Bar(Bar.java:1)") and blank lines, which only make the log unreadable.
 */
function stripStackFrames(text) {
    return text
        .split('\n')
        .filter(line => line.trim() !== '' && !/^\s+at\s/.test(line))
        .join('\n');
}

/**
 * Lavalink usually repeats the exception message in the cause ("my.Exception: <message>").
 * In that case the cause adds nothing.
 */
function isRedundantCause(cause, message) {
    const causeMessage = cause.replace(/^[\w.$]+: /, '').split('\n')[0];
    return causeMessage !== '' && message.includes(causeMessage);
}

/**
 * Builds a readable description from a Lavalink TrackExceptionEvent payload
 * (`{ exception: { message, severity, cause } }`). Falls back to plain strings/JSON.
 */
function formatPayload(payload) {
    if (payload === null || payload === undefined) {
        return 'Unknown error';
    }
    if (typeof payload === 'string') {
        return payload;
    }

    const exception = payload.exception ?? payload;
    const message = exception.message || payload.message;
    if (!message && !exception.cause) {
        try {
            return JSON.stringify(payload);
        } catch {
            return String(payload);
        }
    }

    const cleanMessage = stripStackFrames(message || 'Unknown error');
    let text = cleanMessage;
    if (exception.severity) {
        text += ` (severity: ${exception.severity})`;
    }
    if (exception.cause) {
        const cause = stripStackFrames(String(exception.cause));
        if (!isRedundantCause(cause, cleanMessage)) {
            text += ` | Cause: ${cause.length > MAX_CAUSE_LENGTH ? `${cause.slice(0, MAX_CAUSE_LENGTH)}...` : cause}`;
        }
    }
    return text;
}

module.exports = {
    name: 'trackError',
    formatPayload,
    async execute(player, track, payload) {
        const trackTitle = track?.info?.title || track.name || 'Unknown Title';
        const trackUri = track?.info?.uri ? ` (${track.info.uri})` : '';
        logger.warn(`[RIFFY] Error while playing track "${trackTitle}"${trackUri}: ${formatPayload(payload)}`);

        // Attempt to recover by skipping to the next track if available
        try {
            if (player.queue && player.queue.size > 0) {
                logger.info('[RIFFY] Attempting to recover by skipping to the next track.');
                player.stop();
            }
        } catch (recoveryError) {
            logger.error(`[RIFFY] Failed to recover from track error: ${recoveryError.message}`);

            // If recovery fails, try to reset the player
            try {
                if (player.disconnect) {
                    const disconnected = await player.disconnect();
                    if (disconnected?.destroy) {
                        await disconnected.destroy();
                    }
                    logger.info('[RIFFY] Player reset due to unrecoverable error.');
                }
            } catch (resetError) {
                logger.error(`[RIFFY] Failed to reset player: ${resetError.message}`);
            }
        }
    },
};
