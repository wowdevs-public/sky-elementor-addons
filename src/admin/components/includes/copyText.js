/**
 * Copy plain text to the clipboard, from any origin.
 *
 * `navigator.clipboard` is only defined in a secure context, so it is absent on every
 * site served over plain http — local installs and most staging boxes. Calling it there
 * throws, and optional-chaining it instead makes the call short-circuit and fail with no
 * feedback at all. Both were happening in the admin. This falls back to the old
 * textarea + execCommand path, which still works everywhere.
 *
 * @param {string} text Text to place on the clipboard.
 * @return {Promise<boolean>} Resolves true when the text was copied.
 */
const copyText = (text) => {
    const legacyCopy = () => {
        const field = document.createElement('textarea');

        field.value = text;
        field.setAttribute('readonly', '');
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();

        let ok = false;
        try {
            ok = document.execCommand('copy');
        } catch (e) {
            ok = false;
        }

        document.body.removeChild(field);

        return ok;
    };

    if (navigator.clipboard?.writeText) {
        return navigator.clipboard.writeText(text)
            .then(() => true)
            .catch(() => legacyCopy());
    }

    return Promise.resolve(legacyCopy());
};

export default copyText;
