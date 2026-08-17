/**
 * DOCX Parser - Extracts plain text paragraphs from DOCX files
 * Uses mammoth.js for browser-side DOCX to HTML conversion
 */
var DOCXParser = (function () {

    /**
     * Parse DOCX file and return array of paragraph objects
     * @param {File|ArrayBuffer} fileOrBuffer - DOCX file or ArrayBuffer
     * @returns {Promise<Array<{text: string}>>} Array of paragraph objects
     */
    function parse(fileOrBuffer) {
        return new Promise(function (resolve, reject) {
            var arrayBuffer;
            
            if (fileOrBuffer instanceof ArrayBuffer) {
                arrayBuffer = fileOrBuffer;
                doParse(arrayBuffer, resolve, reject);
            } else if (fileOrBuffer instanceof File || fileOrBuffer instanceof Blob) {
                var reader = new FileReader();
                reader.onload = function (e) {
                    doParse(e.target.result, resolve, reject);
                };
                reader.onerror = function () {
                    reject(new Error('Failed to read file'));
                };
                reader.readAsArrayBuffer(fileOrBuffer);
            } else {
                reject(new Error('Invalid input: expected File or ArrayBuffer'));
            }
        });
    }

    function doParse(arrayBuffer, resolve, reject) {
        if (typeof mammoth === 'undefined') {
            reject(new Error('mammoth.js library not loaded. Please include mammoth.browser.min.js'));
            return;
        }

        var options = {
            styleMap: [
                "p[style-name='Heading 1'] => p.fresh:h1",
                "p[style-name='Heading 2'] => p.fresh:h2",
                "p[style-name='Heading 3'] => p.fresh:h3",
            ],
            convertImage: function () {
                return { src: '' }; // Skip images
            }
        };

        mammoth.extractRawText({ arrayBuffer: arrayBuffer })
            .then(function (result) {
                var text = result.value;
                var paragraphs = extractParagraphs(text);
                
                // Log any conversion messages
                if (result.messages && result.messages.length > 0) {
                    console.log('DOCX conversion messages:', result.messages);
                }
                
                resolve(paragraphs);
            })
            .catch(function (err) {
                reject(new Error('DOCX parsing failed: ' + err.message));
            });
    }

    /**
     * Split raw text into paragraph objects
     * Filters out empty lines and trims whitespace
     */
    function extractParagraphs(text) {
        var lines = text.split(/\r\n|\r|\n/);
        var paragraphs = [];

        for (var i = 0; i < lines.length; i++) {
            var trimmed = lines[i].trim();
            if (trimmed) {
                paragraphs.push({ text: trimmed });
            }
        }

        return paragraphs;
    }

    return {
        parse: parse
    };
})();
