/**
 * Minimal RFC-4180-style CSV parser used by file importers.
 *
 * Handles a UTF-8 BOM, CRLF, quoted fields, doubled quotes, and embedded
 * newlines. It intentionally returns raw string cells; callers validate
 * headers and convert values.
 */
export function parseCsv(text) {
    const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    for (let index = 0; index < input.length; index += 1) {
        const character = input[index];
        if (inQuotes) {
            if (character === '"') {
                if (input[index + 1] === '"') {
                    field += '"';
                    index += 1;
                }
                else {
                    inQuotes = false;
                }
            }
            else {
                field += character;
            }
            continue;
        }
        if (character === '"') {
            inQuotes = true;
        }
        else if (character === ',') {
            row.push(field);
            field = '';
        }
        else if (character === '\n') {
            row.push(field);
            rows.push(row);
            row = [];
            field = '';
        }
        else if (character !== '\r') {
            field += character;
        }
    }
    if (inQuotes)
        throw new Error('unterminated quoted field in CSV');
    if (field.length > 0 || row.length > 0) {
        row.push(field);
        rows.push(row);
    }
    return rows.filter((candidate) => candidate.length > 1 || (candidate[0] ?? '').trim() !== '');
}
