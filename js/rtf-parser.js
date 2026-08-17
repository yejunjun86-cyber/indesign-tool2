/**
 * RTF Parser - Extracts plain text paragraphs from RTF files
 * Handles unicode escapes, hex bytes, code pages, and CJK text
 */
var RTFParser = (function () {

    /**
     * Parse RTF string and return array of paragraph objects
     * @param {string} rtf - Raw RTF content
     * @returns {Array<{text: string}>} Array of paragraph objects
     */
    function parse(rtf) {
        var paragraphs = [];
        var currentText = '';
        var i = 0;
        var len = rtf.length;
        var groupDepth = 0;
        var skipGroups = []; // Stack of group depths where we should skip content
        var skipDepth = -1; // Current skip depth (-1 = not skipping)
        var ucSkip = 1; // Default \uc value (bytes to skip after \u)
        var hexBuffer = ''; // Buffer for collecting \'xx sequences
        var fontTable = {}; // Map font index -> charset
        var currentFont = -1;
        var codePage = 0; // From \ansicpg
        var inDestination = false; // In a {\*...} optional group

        while (i < len) {
            var ch = rtf[i];

            // Handle hex buffer flush
            if (hexBuffer && ch !== '\\' && ch !== '\'' && !isHexChar(ch)) {
                currentText += decodeHex(hexBuffer, codePage);
                hexBuffer = '';
            }

            if (ch === '{') {
                // Flush hex buffer
                if (hexBuffer) {
                    currentText += decodeHex(hexBuffer, codePage);
                    hexBuffer = '';
                }
                groupDepth++;

                // Check for \* (optional group / destination)
                if (rtf[i + 1] === '\\' && rtf[i + 2] === '*') {
                    if (skipDepth === -1) {
                        skipDepth = groupDepth;
                    }
                    i += 3;
                    // Skip the control word after \*
                    while (i < len && rtf[i] !== ' ' && rtf[i] !== '\\' && rtf[i] !== '{' && rtf[i] !== '}') {
                        i++;
                    }
                    continue;
                }

                // Check for known non-text groups
                var afterBrace = rtf.substring(i + 1, i + 20);
                if (afterBrace.match(/^\\fonttbl/) || 
                    afterBrace.match(/^\\colortbl/) || 
                    afterBrace.match(/^\\stylesheet/) ||
                    afterBrace.match(/^\\info/) ||
                    afterBrace.match(/^\\header/) ||
                    afterBrace.match(/^\\footer/) ||
                    afterBrace.match(/^\\pict/) ||
                    afterBrace.match(/^\\object/) ||
                    afterBrace.match(/^\\themedata/) ||
                    afterBrace.match(/^\\colorschememapping/) ||
                    afterBrace.match(/^\\datastore/) ||
                    afterBrace.match(/^\\listtable/) ||
                    afterBrace.match(/^\\listoverridetable/)) {
                    if (skipDepth === -1) {
                        skipDepth = groupDepth;
                    }
                }
                i++;
                continue;
            }

            if (ch === '}') {
                // Flush hex buffer
                if (hexBuffer) {
                    currentText += decodeHex(hexBuffer, codePage);
                    hexBuffer = '';
                }
                if (skipDepth === groupDepth) {
                    skipDepth = -1;
                }
                groupDepth--;
                if (groupDepth < 0) groupDepth = 0;
                i++;
                continue;
            }

            // If we're in a skip group, skip everything
            if (skipDepth !== -1) {
                i++;
                continue;
            }

            if (ch === '\\') {
                // Only flush hex buffer if this is NOT another hex escape (\'xx)
                // Consecutive \'xx sequences should be collected together for multi-byte decoding
                if (hexBuffer && rtf[i + 1] !== '\'') {
                    currentText += decodeHex(hexBuffer, codePage);
                    hexBuffer = '';
                }

                var next = rtf[i + 1];

                // Control symbol (single non-alpha character after \)
                if (next && !isAlpha(next)) {
                    switch (next) {
                        case '\\':
                            currentText += '\\';
                            break;
                        case '{':
                            currentText += '{';
                            break;
                        case '}':
                            currentText += '}';
                            break;
                        case '~':
                            currentText += '\u00A0'; // Non-breaking space
                            break;
                        case '-':
                            currentText += '\u00AD'; // Soft hyphen
                            break;
                        case '_':
                            currentText += '\u2011'; // Non-breaking hyphen
                            break;
                        case '\'':
                            // Hex escape \'xx - collect two hex digits
                            var hex = rtf.substring(i + 2, i + 4);
                            if (hexBuffer) {
                                // Append to existing buffer for multi-byte sequences
                                hexBuffer += hex;
                            } else {
                                hexBuffer = hex;
                            }
                            i += 4; // Skip \'xx (4 chars: \ ' x x)
                            continue;
                        case '\r':
                        case '\n':
                            // In macOS TextEdit RTF, \ followed by newline = paragraph break
                            if (hexBuffer) {
                                currentText += decodeHex(hexBuffer, codePage);
                                hexBuffer = '';
                            }
                            var trimmedPara = currentText.replace(/\n/g, '').trim();
                            if (trimmedPara) {
                                paragraphs.push({ text: trimmedPara });
                            }
                            currentText = '';
                            break;
                        case '*':
                            // Already handled above
                            break;
                        case ':':
                        case '|':
                            // Sub-entry in index - ignore
                            break;
                    }
                    i += 2;
                    continue;
                }

                // Control word (alphabetic characters after \)
                var cwStart = i + 1;
                var j = cwStart;
                while (j < len && isAlpha(rtf[j])) {
                    j++;
                }
                var controlWord = rtf.substring(cwStart, j);

                // Parse numeric parameter (optional)
                var param = null;
                var negParam = false;
                if (rtf[j] === '-') {
                    negParam = true;
                    j++;
                }
                if (rtf[j] >= '0' && rtf[j] <= '9') {
                    var numStart = j;
                    while (rtf[j] >= '0' && rtf[j] <= '9') {
                        j++;
                    }
                    param = parseInt(rtf.substring(numStart, j), 10);
                    if (negParam) param = -param;
                }

                // Skip the space after control word (if present)
                if (rtf[j] === ' ') {
                    j++;
                }

                i = j;

                // Process control words
                switch (controlWord) {
                    case 'par':
                        // Paragraph break
                        var trimmed = currentText.replace(/\n/g, '').trim();
                        if (trimmed) {
                            paragraphs.push({ text: trimmed });
                        }
                        currentText = '';
                        break;

                    case 'line':
                        currentText += '\n';
                        break;

                    case 'tab':
                        currentText += '\t';
                        break;

                    case 'u':
                        // Unicode character
                        if (param !== null) {
                            // Handle negative values (two's complement for 16-bit)
                            if (param < 0) param += 65536;
                            currentText += String.fromCharCode(param);

                            // Skip the ANSI fallback bytes (controlled by \uc)
                            for (var k = 0; k < ucSkip && i < len; k++) {
                                if (rtf[i] === '\\') {
                                    // Skip the fallback control word or hex escape
                                    if (rtf[i + 1] === '\'') {
                                        i += 4; // Skip \'xx
                                    } else if (rtf[i + 1] && isAlpha(rtf[i + 1])) {
                                        // Skip control word
                                        i++;
                                        while (i < len && isAlpha(rtf[i])) i++;
                                        if (rtf[i] === ' ') i++;
                                        // Also skip numeric param
                                        if (rtf[i] >= '0' && rtf[i] <= '9') {
                                            while (i < len && rtf[i] >= '0' && rtf[i] <= '9') i++;
                                            if (rtf[i] === ' ') i++;
                                        }
                                    } else {
                                        i++; // Skip single char
                                    }
                                } else {
                                    i++; // Skip single char
                                }
                            }
                        }
                        break;

                    case 'uc':
                        ucSkip = (param !== null) ? param : 1;
                        break;

                    case 'ansicpg':
                        codePage = (param !== null) ? param : 0;
                        break;

                    case 'f':
                        currentFont = (param !== null) ? param : currentFont;
                        break;

                    case 'cpg':
                        codePage = (param !== null) ? param : codePage;
                        break;

                    case 'fcharset':
                        // Map font charset to code page
                        if (param !== null && currentFont >= 0) {
                            fontTable[currentFont] = param;
                        }
                        break;

                    case 'plain':
                        currentFont = -1;
                        break;

                    case 'rtf':
                    case 'ansi':
                    case 'mac':
                    case 'pc':
                    case 'pca':
                        // Document encoding - ignore
                        break;

                    case 'b':
                    case 'i':
                    case 'ul':
                    case 'ulnone':
                    case 'strike':
                    case 'outl':
                    case 'shad':
                    case 'scaps':
                    case 'caps':
                    case 'v':
                        // Character formatting - ignore
                        break;

                    case 'fs':
                    case 'f':
                    case 'cf':
                    case 'cb':
                    case 'highlight':
                        // Formatting with params - already consumed
                        break;

                    case 'pard':
                        // Reset paragraph formatting
                        currentFont = -1;
                        break;

                    case 'ql':
                    case 'qr':
                    case 'qc':
                    case 'qj':
                        // Alignment - ignore
                        break;

                    case 'fi':
                    case 'li':
                    case 'ri':
                    case 'sb':
                    case 'sa':
                    case 'sl':
                    case 'slmult':
                        // Paragraph spacing/indent - ignore
                        break;

                    case 'paperw':
                    case 'paperh':
                    case 'margl':
                    case 'margr':
                    case 'margt':
                    case 'margb':
                        // Page setup - ignore
                        break;

                    case 'sectd':
                    case 'sect':
                        // Section break - treat like paragraph
                        break;

                    case 'page':
                    case 'column':
                        // Page/column break - ignore
                        break;

                    case 'pntext':
                    case 'pn':
                        // List numbering - ignore for now
                        break;

                    case 'field':
                    case 'fldrslt':
                    case 'fldinst':
                        // Field codes - ignore
                        break;

                    case 'nesttable':
                    case 'trowd':
                    case 'cell':
                    case 'row':
                        // Table - treat cell/row as paragraph break
                        break;

                    default:
                        // Unknown control word - ignore
                        break;
                }
                continue;
            }

            // Regular character
            if (ch !== '\r' && ch !== '\n') {
                currentText += ch;
            }
            i++;
        }

        // Flush remaining hex buffer
        if (hexBuffer) {
            currentText += decodeHex(hexBuffer, codePage);
            hexBuffer = '';
        }

        // Don't forget the last paragraph
        var lastTrimmed = currentText.replace(/\n/g, '').trim();
        if (lastTrimmed) {
            paragraphs.push({ text: lastTrimmed });
        }

        return paragraphs;
    }

    function isAlpha(ch) {
        return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z');
    }

    function isHexChar(ch) {
        return (ch >= '0' && ch <= '9') || (ch >= 'a' && ch <= 'f') || (ch >= 'A' && ch <= 'F');
    }

    /**
     * Decode hex byte sequence to string using detected encoding
     * @param {string} hexStr - Hex string like "d6d0" (can be any even length)
     * @param {number} codePage - Code page number
     * @returns {string} Decoded string
     */
    function decodeHex(hexStr, codePage) {
        if (!hexStr || hexStr.length < 2) return '';

        // Convert hex string to byte array
        var bytes = [];
        for (var i = 0; i + 1 < hexStr.length; i += 2) {
            bytes.push(parseInt(hexStr.substring(i, i + 2), 16));
        }

        // Try to determine encoding
        // Common Chinese code pages: 936 (GBK), 950 (Big5), 1200 (UTF-16LE)
        // Also check for UTF-8 sequences

        // Try UTF-8 first (most universal)
        var utf8Result = tryDecodeUTF8(bytes);
        if (utf8Result !== null) {
            return utf8Result;
        }

        // Try GBK (CP936) - most common for Chinese Windows
        if (codePage === 936 || codePage === 0) {
            var gbkResult = tryDecodeGBK(bytes);
            if (gbkResult !== null) {
                return gbkResult;
            }
        }

        // Try Big5 (CP950)
        if (codePage === 950) {
            var big5Result = tryDecodeBig5(bytes);
            if (big5Result !== null) {
                return big5Result;
            }
        }

        // Try CP1252 (Windows-1252) for smart quotes and special chars
        // macOS RTF often uses CP1252 quotes (0x93=" 0x94=") even in GBK documents
        var cp1252Result = tryDecodeCP1252(bytes);
        if (cp1252Result !== null) {
            return cp1252Result;
        }

        // Fallback: mixed decode - try GBK for 2-byte sequences, CP1252 for single bytes
        var mixedResult = tryMixedDecode(bytes, codePage);
        if (mixedResult !== null) {
            return mixedResult;
        }

        // Last resort: Latin-1 (ISO 8859-1)
        var result = '';
        for (var k = 0; k < bytes.length; k++) {
            result += String.fromCharCode(bytes[k]);
        }
        return result;
    }

    function tryDecodeUTF8(bytes) {
        // First try TextDecoder with fatal mode (strict validation)
        if (typeof TextDecoder !== 'undefined') {
            try {
                var decoder = new TextDecoder('utf-8', { fatal: true });
                var uint8 = new Uint8Array(bytes);
                return decoder.decode(uint8);
            } catch (e) {
                // Invalid UTF-8, fall through to return null
            }
        }

        // Manual UTF-8 decode with strict validation
        var result = '';
        var i = 0;
        while (i < bytes.length) {
            var b = bytes[i];
            if (b < 0x80) {
                // ASCII
                result += String.fromCharCode(b);
                i++;
            } else if (b >= 0xC2 && b < 0xE0) {
                // 2-byte sequence (0xC0-0xC1 are overlong, reject)
                if (i + 1 >= bytes.length) return null;
                if (!isUTF8Cont(bytes[i + 1])) return null;
                var c = ((b & 0x1F) << 6) | (bytes[i + 1] & 0x3F);
                result += String.fromCharCode(c);
                i += 2;
            } else if (b >= 0xE0 && b < 0xF0) {
                // 3-byte sequence
                if (i + 2 >= bytes.length) return null;
                if (!isUTF8Cont(bytes[i + 1]) || !isUTF8Cont(bytes[i + 2])) return null;
                // Check for overlong (E0 80-9F) and surrogates (ED A0-BF)
                if (b === 0xE0 && bytes[i + 1] < 0xA0) return null;
                if (b === 0xED && bytes[i + 1] >= 0xA0) return null;
                var c2 = ((b & 0x0F) << 12) | ((bytes[i + 1] & 0x3F) << 6) | (bytes[i + 2] & 0x3F);
                result += String.fromCharCode(c2);
                i += 3;
            } else if (b >= 0xF0 && b < 0xF5) {
                // 4-byte sequence
                if (i + 3 >= bytes.length) return null;
                if (!isUTF8Cont(bytes[i + 1]) || !isUTF8Cont(bytes[i + 2]) || !isUTF8Cont(bytes[i + 3])) return null;
                // Check for overlong and out-of-range
                if (b === 0xF0 && bytes[i + 1] < 0x90) return null;
                if (b === 0xF4 && bytes[i + 1] >= 0x90) return null;
                var c3 = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3F) << 12) | ((bytes[i + 2] & 0x3F) << 6) | (bytes[i + 3] & 0x3F);
                c3 -= 0x10000;
                result += String.fromCharCode(0xD800 + (c3 >> 10));
                result += String.fromCharCode(0xDC00 + (c3 & 0x3FF));
                i += 4;
            } else {
                // Invalid UTF-8 byte (0x80-0xBF continuation without lead, or 0xF5-0xFF)
                return null;
            }
        }
        return result;
    }

    function isUTF8Cont(b) {
        return b >= 0x80 && b <= 0xBF;
    }

    function tryDecodeGBK(bytes) {
        try {
            if (typeof TextDecoder !== 'undefined') {
                var decoder = new TextDecoder('gbk', { fatal: true });
                var uint8 = new Uint8Array(bytes);
                return decoder.decode(uint8);
            }
        } catch (e) {
            // TextDecoder not available or doesn't support gbk
        }

        // No reliable manual GBK decode - return null to fall back
        return null;
    }

    function tryDecodeBig5(bytes) {
        try {
            if (typeof TextDecoder !== 'undefined') {
                var decoder = new TextDecoder('big5', { fatal: true });
                var uint8 = new Uint8Array(bytes);
                return decoder.decode(uint8);
            }
        } catch (e) {
            // TextDecoder not available or doesn't support big5
        }
        return null;
    }

    // CP1252 (Windows-1252) mapping for bytes 0x80-0x9F
    // These are not defined in ISO 8859-1 (Latin-1) but are used in Windows
    var CP1252_MAP = {
        0x80: 0x20AC, // € Euro sign
        0x82: 0x201A, // ‚ Single low-9 quotation mark
        0x83: 0x0192, // ƒ Latin small letter f with hook
        0x84: 0x201E, // „ Double low-9 quotation mark
        0x85: 0x2026, // … Horizontal ellipsis
        0x86: 0x2020, // † Dagger
        0x87: 0x2021, // ‡ Double dagger
        0x88: 0x02C6, // ˆ Modifier letter circumflex accent
        0x89: 0x2030, // ‰ Per mille sign
        0x8A: 0x0160, // Š Latin capital letter S with caron
        0x8B: 0x2039, // ‹ Single left-pointing angle quotation mark
        0x8C: 0x0152, // Œ Latin capital ligature OE
        0x8E: 0x017D, // Ž Latin capital letter Z with caron
        0x91: 0x2018, // ' Left single quotation mark
        0x92: 0x2019, // ' Right single quotation mark
        0x93: 0x201C, // " Left double quotation mark
        0x94: 0x201D, // " Right double quotation mark
        0x95: 0x2022, // • Bullet
        0x96: 0x2013, // – En dash
        0x97: 0x2014, // — Em dash
        0x98: 0x02DC, // ˜ Small tilde
        0x99: 0x2122, // ™ Trade mark sign
        0x9A: 0x0161, // š Latin small letter s with caron
        0x9B: 0x203A, // › Single right-pointing angle quotation mark
        0x9C: 0x0153, // œ Latin small ligature oe
        0x9E: 0x017E, // ž Latin small letter z with caron
        0x9F: 0x0178  // Ÿ Latin capital letter Y with diaeresis
    };

    function tryDecodeCP1252(bytes) {
        // Check if all bytes are valid CP1252
        for (var i = 0; i < bytes.length; i++) {
            var b = bytes[i];
            // Bytes 0x00-0x7F are ASCII (valid)
            // Bytes 0xA0-0xFF are same as Latin-1 (valid)
            // Bytes 0x80-0x9F: only some are defined in CP1252
            // 0x81, 0x8D, 0x8F, 0x90, 0x9D are undefined in CP1252
            if (b >= 0x80 && b <= 0x9F) {
                if (b === 0x81 || b === 0x8D || b === 0x8F || b === 0x90 || b === 0x9D) {
                    return null; // Undefined in CP1252
                }
            }
        }

        // Decode using CP1252 mapping
        var result = '';
        for (var j = 0; j < bytes.length; j++) {
            var b2 = bytes[j];
            if (CP1252_MAP[b2]) {
                result += String.fromCharCode(CP1252_MAP[b2]);
            } else {
                result += String.fromCharCode(b2);
            }
        }
        return result;
    }

    /**
     * Mixed decode: try GBK for 2-byte sequences, CP1252 for single bytes
     * This handles RTF files that mix GBK Chinese text with CP1252 smart quotes
     */
    function tryMixedDecode(bytes, codePage) {
        var result = '';
        var i = 0;
        var hasMultiByte = false;

        while (i < bytes.length) {
            var b = bytes[i];

            // Check if this could be a GBK lead byte (0x81-0xFE)
            if (b >= 0x81 && b <= 0xFE && i + 1 < bytes.length) {
                var b2 = bytes[i + 1];
                // GBK trail byte: 0x40-0x7E or 0x80-0xFE
                if ((b2 >= 0x40 && b2 <= 0x7E) || (b2 >= 0x80 && b2 <= 0xFE)) {
                    // Try to decode this 2-byte sequence as GBK
                    try {
                        if (typeof TextDecoder !== 'undefined') {
                            var decoder = new TextDecoder('gbk', { fatal: true });
                            var char = decoder.decode(new Uint8Array([b, b2]));
                            result += char;
                            hasMultiByte = true;
                            i += 2;
                            continue;
                        }
                    } catch (e) {
                        // Not a valid GBK sequence, try CP1252
                    }
                }
            }

            // Try CP1252 for single byte
            if (b >= 0x80 && b <= 0x9F && CP1252_MAP[b]) {
                result += String.fromCharCode(CP1252_MAP[b]);
                i++;
            } else if (b < 0x80 || b >= 0xA0) {
                // ASCII or Latin-1
                result += String.fromCharCode(b);
                i++;
            } else {
                // Undefined byte, use as-is
                result += String.fromCharCode(b);
                i++;
            }
        }

        return hasMultiByte ? result : null;
    }

    return {
        parse: parse
    };
})();
