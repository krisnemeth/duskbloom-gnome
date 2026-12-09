// What the updater needs to know about GitHub releases. Plain JavaScript,
// so it can be tested outside GNOME.

export const RELEASES_API = 'https://api.github.com/repos/krisnemeth/duskbloom-gnome/releases/latest';
export const RELEASES_PAGE = 'https://github.com/krisnemeth/duskbloom-gnome/releases/latest';
export const ZIP_NAME = 'duskbloom@krisnemeth.github.io.shell-extension.zip';

/** The version and zip URL of GitHub's latest-release JSON, or null if
 * it isn't one or has no zip. */
export function parseRelease(json) {
    let release;
    try {
        release = JSON.parse(json);
    } catch {
        return null;
    }
    const tag = release?.tag_name;
    const zip = release?.assets?.find?.(a => a?.name === ZIP_NAME)?.browser_download_url;
    if (typeof tag !== 'string' || typeof zip !== 'string')
        return null;
    return {version: tag.replace(/^v/, ''), zip};
}

/** Compares dotted version numbers: 1.0.10 is newer than 1.0.9. */
export function isNewer(a, b) {
    const x = String(a).split('.').map(n => parseInt(n, 10) || 0);
    const y = String(b).split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
        const l = x[i] ?? 0, r = y[i] ?? 0;
        if (l !== r)
            return l > r;
    }
    return false;
}
