/**
 * JSX Generator - Converts content array + config to InDesign ExtendScript (.jsx)
 * Generates properly formatted JSX with Unicode escaping for all non-ASCII characters
 */
var JSXGenerator = (function () {

    /**
     * Generate InDesign ExtendScript from content and configuration
     */
    function generate(content, config) {
        var contentEntries = buildContentEntries(content);
        var fallbackBlock = buildFallbackBlock(config.fallbacks);
        var headerBlock = buildHeader(content.length, config);
        
        var jsx = '';
        jsx += '\uFEFF';  // UTF-8 BOM — critical for Windows ExtendScript Toolkit
        jsx += '#target indesign\n';
        jsx += headerBlock;
        jsx += '\n(function () {\n';
        jsx += '\n    // ==================== Configuration ====================\n';
        jsx += '\n    var TEMPLATE_PATH = ' + jsString(config.templatePath) + ';\n';
        jsx += '    var OUTPUT_NAME = ' + jsString(config.outputName) + ';\n';
        jsx += '    var FRAME_X = ' + config.frameX + ';\n';
        jsx += '    var FRAME_Y = ' + config.frameY + ';\n';
        jsx += '    var FRAME_W = ' + config.frameW + ';\n';
        jsx += '    var FRAME_H = ' + config.frameH + ';\n';
        jsx += '    var MAX_OVERFLOW_PAGES = ' + config.maxOverflow + ';\n';
        jsx += '\n    // ==================== Content ====================\n';
        jsx += '    // Format: [text, paragraph_style_name]\n';
        jsx += '    var contentList = [\n';
        jsx += contentEntries;
        jsx += '    ];\n';
        jsx += '\n    // ==================== Utility Functions ====================\n';
        jsx += UTILITY_FUNCTIONS;
        jsx += fallbackBlock;
        jsx += '\n    // ==================== Main Flow ====================\n';
        jsx += MAIN_FLOW;
        jsx += '\n})();\n';
        
        return jsx;
    }

    // ==================== Static Templates ====================

    var UTILITY_FUNCTIONS = '\
\n    function findStyle(doc, name) {\n\
        try {\n\
            var s = doc.paragraphStyles.itemByName(name);\n\
            if (s && s.isValid) return s;\n\
        } catch (e) {}\n\
        try {\n\
            for (var i = 0; i < doc.paragraphStyleGroups.length; i++) {\n\
                var sg = doc.paragraphStyleGroups[i];\n\
                var s2 = sg.paragraphStyles.itemByName(name);\n\
                if (s2 && s2.isValid) return s2;\n\
            }\n\
        } catch (e) {}\n\
        return null;\n\
    }\n\
\n    function getParagraphStyle(doc, name) {\n\
        var style = findStyle(doc, name);\n\
        if (style) return style;\n';

    var MAIN_FLOW = '\
\n    try {\n\
\n        // Step 1: Open template (cross-platform: search several locations)\n\
        // Tries in order: script folder -> user desktop -> user home -> manual pick.\n\
        // The TEMPLATE_PATH constant above is just one of the candidates;\n\
        // the script does NOT fail just because that exact path is missing.\n\
        function findTemplateFile() {\n\
            var candidates = [];\n\
\n\
            // 1) Exact path from config (macOS-style or Windows-style)\n\
            if (TEMPLATE_PATH) {\n\
                candidates.push(TEMPLATE_PATH);\n\
            }\n\
\n\
            // 2) Script own folder + template filename\n\
            try {\n\
                var self = new File($.fileName);\n\
                var selfFolder = self.parent;\n\
                var templateName = "' + toJSUnicode('\u5C0F\u5347\u521D\u4E3B\u4E66\u5185\u6587\u7248\u5F0F-\u6A21\u677F.idml') + '";\n\
                candidates.push(selfFolder.fsName + "/" + templateName);\n\
            } catch (e) {}\n\
\n\
            // 3) Desktop (Folder.desktop is cross-platform in ExtendScript)\n\
            try {\n\
                var desktop = Folder.desktop;\n\
                if (desktop) candidates.push(desktop.fsName + "/" + templateName);\n\
            } catch (e) {}\n\
\n\
            // 4) User home\n\
            try {\n\
                candidates.push(Folder.myDocuments.fsName + "/" + templateName);\n\
            } catch (e) {}\n\
\n\
            for (var k = 0; k < candidates.length; k++) {\n\
                var f = new File(candidates[k]);\n\
                if (f.exists) return f;\n\
            }\n\
            return null;\n\
        }\n\
\n\
        var templateFile = findTemplateFile();\n\
        if (!templateFile) {\n\
            templateFile = File.openDialog(\n\
                "' + toJSUnicode('\u672A\u627E\u5230\u6A21\u677F\u6587\u4EF6\uFF08\u5C0F\u5347\u521D\u4E3B\u4E66\u5185\u6587\u7248\u5F0F-\u6A21\u677F.idml\uFF09\u3002\u8BF7\u624B\u52A8\u9009\u62E9\u4F60\u7684 .idml \u6A21\u677F\u6587\u4EF6\u3002') + '",\n\
                function (f) {\n\
                    return f instanceof Folder || /\\.idml$/i.test(f.name);\n\
                },\n\
                false\n\
            );\n\
            if (!templateFile) {\n\
                alert("' + toJSUnicode('\u672A\u9009\u62E9\u6A21\u677F\u6587\u4EF6\uFF0C\u811A\u672C\u7EC8\u6B62\u3002') + '");\n\
                return;\n\
            }\n\
        }\n\
\n\
        $.writeln("' + toJSUnicode('\u6B63\u5728\u6253\u5F00\u6A21\u677F\uFF1A') + '" + templateFile.fsName);\n\
        var doc = app.open(templateFile);\n\
        $.writeln("' + toJSUnicode('\u6A21\u677F\u5DF2\u6253\u5F00\u3002') + '");\n\
\n        doc.viewPreferences.horizontalMeasurementUnits = MeasurementUnits.MILLIMETERS;\n\
        doc.viewPreferences.verticalMeasurementUnits = MeasurementUnits.MILLIMETERS;\n\
\n        // Step 2: Create text frame\n\
        var firstPage = doc.pages[0];\n\
        var textFrame = firstPage.textFrames.add();\n\
        textFrame.geometricBounds = [\n\
            FRAME_Y,\n\
            FRAME_X,\n\
            FRAME_Y + FRAME_H,\n\
            FRAME_X + FRAME_W\n\
        ];\n\
\n        $.writeln("' + toJSUnicode('\u6587\u672C\u6846\u5DF2\u521B\u5EFA\uFF1A') + '" + FRAME_W + " \\u00D7 " + FRAME_H + " mm");\n\
\n        // Step 3: Insert content with paragraph styles\n\
        var story = textFrame.parentStory;\n\
        var missingStyles = [];\n\
        var totalParas = contentList.length;\n\
\n        for (var i = 0; i < totalParas; i++) {\n\
            var text = contentList[i][0];\n\
            var styleName = contentList[i][1];\n\
\n            var ip = story.insertionPoints.lastItem();\n\
            ip.contents = text;\n\
\n            var para = story.paragraphs.lastItem();\n\
            var style = getParagraphStyle(doc, styleName);\n\
            if (style) {\n\
                para.appliedParagraphStyle = style;\n\
            } else {\n\
                if (missingStyles.indexOf(styleName) === -1) {\n\
                    missingStyles.push(styleName);\n\
                }\n\
                $.writeln("  \\u26A0 ' + toJSUnicode('\u672A\u627E\u5230\u6BB5\u843D\u6837\u5F0F\uFF1A') + '" + styleName);\n\
            }\n\
\n            if (i < totalParas - 1) {\n\
                story.insertionPoints.lastItem().contents = "\\r";\n\
            }\n\
        }\n\
\n        $.writeln("' + toJSUnicode('\u5185\u5BB9\u63D2\u5165\u5B8C\u6210\uFF0C\u5171 ') + '" + totalParas + " ' + toJSUnicode('\u6BB5\u3002') + '");\n\
\n        // Step 4: Handle overflow with threaded text frames\n\
        var currentFrame = textFrame;\n\
        var overflowCount = 0;\n\
\n        while (currentFrame.overflows && overflowCount < MAX_OVERFLOW_PAGES) {\n\
            overflowCount++;\n\
            var newPage = doc.pages.add();\n\
            if (firstPage.appliedMaster) {\n\
                newPage.appliedMaster = firstPage.appliedMaster;\n\
            }\n\
            var newFrame = newPage.textFrames.add();\n\
            newFrame.geometricBounds = [\n\
                FRAME_Y,\n\
                FRAME_X,\n\
                FRAME_Y + FRAME_H,\n\
                FRAME_X + FRAME_W\n\
            ];\n\
            currentFrame.nextTextFrame = newFrame;\n\
            currentFrame = newFrame;\n\
            $.writeln("  ' + toJSUnicode('\u6EA2\u51FA\u5904\u7406\uFF1A\u5DF2\u521B\u5EFA\u7B2C ') + '" + (overflowCount + 1) + " ' + toJSUnicode('\u4E2A\u4E32\u8054\u6587\u672C\u6846\u3002') + '");\n\
        }\n\
\n        // Step 5: Save file\n\
        var outputPath = templateFile.parent.fsName + "/" + OUTPUT_NAME;\n\
        var outputFile = new File(outputPath);\n\
        doc.save(outputFile);\n\
        $.writeln("' + toJSUnicode('\u6587\u4EF6\u5DF2\u4FDD\u5B58\uFF1A') + '" + outputPath);\n\
\n        // Summary\n\
        var msg = "' + toJSUnicode('\u6392\u7248\u5B8C\u6210\uFF01\\n\\n') + '";\n\
        msg += "' + toJSUnicode('\u8F93\u51FA\u6587\u4EF6\uFF1A') + '" + outputPath + "\\n";\n\
        msg += "' + toJSUnicode('\u5185\u5BB9\u6BB5\u6570\uFF1A') + '" + totalParas + "\\n";\n\
        if (overflowCount > 0) {\n\
            msg += "' + toJSUnicode('\u4E32\u8054\u6EA2\u51FA\u9875\uFF1A') + '" + overflowCount + " ' + toJSUnicode('\u9875\\n') + '";\n\
        }\n\
        if (missingStyles.length > 0) {\n\
            msg += "\\n\\u26A0 ' + toJSUnicode('\u4EE5\u4E0B\u6BB5\u843D\u6837\u5F0F\u672A\u5728\u6A21\u677F\u4E2D\u627E\u5230\uFF1A\\n') + '";\n\
            for (var j = 0; j < missingStyles.length; j++) {\n\
                msg += "  \\u2022 " + missingStyles[j] + "\\n";\n\
            }\n\
        }\n\
        alert(msg);\n\
\n    } catch (err) {\n\
        var errMsg = "' + toJSUnicode('\u811A\u672C\u6267\u884C\u51FA\u9519\uFF1A\\n') + '" + err.message;\n\
        if (err.line) {\n\
            errMsg += "' + toJSUnicode('\\n\uFF08\u884C\u53F7\uFF1A') + '" + err.line + "' + toJSUnicode('\uFF09') + '";\n\
        }\n\
        alert(errMsg);\n\
        $.writeln("ERROR: " + err.message + " (line " + (err.line || "?") + ")");\n\
    }\n';

    // ==================== Builder Functions ====================

    function buildHeader(count, config) {
        var date = new Date().toISOString();
        var lines = [
            '/*',
            ' * ============================================================',
            ' *  InDesign ExtendScript - Auto-generated by Script Generator',
            ' * ============================================================',
            ' *',
            ' *  Content entries: ' + count,
            ' *  Generated: ' + date,
            ' *',
            ' *  Features:',
            ' *    1. Opens IDML template (with paragraph styles, master pages, etc.)',
            ' *    2. Creates text frame at (' + config.frameX + 'mm, ' + config.frameY + 'mm) - ' + config.frameW + 'x' + config.frameH + 'mm',
            ' *    3. Inserts content with paragraph styles',
            ' *    4. Auto-creates threaded text frames on overflow',
            ' *    5. Saves as .indd file',
            ' *',
            ' *  Usage:',
            ' *    Place in InDesign Scripts panel, or open in ExtendScript Toolkit',
            ' * ============================================================',
            ' */'
        ];
        return '\n' + lines.join('\n') + '\n';
    }

    function buildContentEntries(content) {
        var lines = '';
        for (var i = 0; i < content.length; i++) {
            var entry = content[i];
            var jsText = jsString(entry.text);
            var jsStyle = jsString(entry.style);
            var comment = makeComment(entry.text, 50);
            lines += '        // ' + comment + '\n';
            lines += '        [' + jsText + ', ' + jsStyle + ']';
            if (i < content.length - 1) lines += ',';
            lines += '\n';
        }
        return lines;
    }

    function buildFallbackBlock(fallbacks) {
        if (!fallbacks || fallbacks.length === 0) {
            return '        return null;\n    }\n';
        }
        
        var lines = '        var fallbacks = {\n';
        for (var i = 0; i < fallbacks.length; i++) {
            var fb = fallbacks[i];
            if (fb.from && fb.to) {
                var comma = i < fallbacks.length - 1 ? ',' : '';
                lines += '            ' + jsString(fb.from) + ': ' + jsString(fb.to) + comma + '\n';
            }
        }
        lines += '        };\n';
        lines += '        if (fallbacks[name]) {\n';
        lines += '            style = findStyle(doc, fallbacks[name]);\n';
        lines += '            if (style) return style;\n';
        lines += '        }\n';
        lines += '        return null;\n';
        lines += '    }\n';
        return lines;
    }

    // ==================== Utility Functions ====================

    /**
     * Convert a string to a JS string literal with Unicode escaping
     */
    function jsString(s) {
        if (s === null || s === undefined) return '""';
        var result = '"';
        for (var i = 0; i < s.length; i++) {
            var ch = s[i];
            var code = s.charCodeAt(i);
            switch (ch) {
                case '"':
                    result += '\\"';
                    break;
                case '\\':
                    result += '\\\\';
                    break;
                case '\t':
                    result += '\\t';
                    break;
                case '\r':
                    result += '\\r';
                    break;
                case '\n':
                    result += '\\n';
                    break;
                default:
                    if (code < 32) {
                        // Skip control characters
                    } else if (code > 127) {
                        result += '\\u' + ('0000' + code.toString(16).toUpperCase()).slice(-4);
                    } else {
                        result += ch;
                    }
                    break;
            }
        }
        result += '"';
        return result;
    }

    /**
     * Convert a Unicode string to JS unicode escape sequence (for use in static templates)
     */
    function toJSUnicode(s) {
        var result = '';
        for (var i = 0; i < s.length; i++) {
            var code = s.charCodeAt(i);
            if (code > 127) {
                result += '\\u' + ('0000' + code.toString(16).toUpperCase()).slice(-4);
            } else if (code === 0x5C) {
                result += '\\\\';
            } else if (code === 0x22) {
                result += '\\"';
            } else {
                result += s[i];
            }
        }
        return result;
    }

    function makeComment(text, maxLen) {
        var cleaned = text.replace(/\n/g, ' ').replace(/\t/g, ' ');
        // Escape non-ASCII to \uXXXX for cross-platform compatibility
        // (Windows ExtendScript may misinterpret raw UTF-8 in comments)
        var result = '';
        for (var i = 0; i < cleaned.length; i++) {
            var code = cleaned.charCodeAt(i);
            if (code > 127) {
                result += '\\u' + ('0000' + code.toString(16).toUpperCase()).slice(-4);
            } else {
                result += cleaned[i];
            }
            if (result.length >= maxLen) break;
        }
        if (result.length >= maxLen) {
            return result.substring(0, maxLen - 3) + '...';
        }
        return result;
    }

    return {
        generate: generate,
        jsString: jsString
    };
})();
