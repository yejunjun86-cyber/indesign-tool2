/**
 * Main Application - Coordinates file upload, parsing, style assignment,
 * configuration, and JSX generation
 */
(function () {
    'use strict';

    // ==================== State ====================
    var state = {
        paragraphs: [],      // [{text: string}]
        content: [],         // [{text: string, style: string}]
        styleList: [
            '章节名',
            '正文一级标题',
            '语文正文二级标题',
            '考点说明',
            '正文二级小标题',
            '正文',
            '易错点标题',
            '易错点正文',
            '考点精炼标题',
            '考点精炼正文'
        ],
        fallbacks: [
            { from: '考点精炼标考点精炼正文', to: '考点精炼正文' },
            { from: '考点精练标题', to: '考点精炼标题' },
            { from: '考点精练正文', to: '考点精炼正文' }
        ],
        config: {
            templatePath: '~/Desktop/小升初主书内文版式-模板.idml',
            outputName: 'output.indd',
            frameX: 20,
            frameY: 14,
            frameW: 175,
            frameH: 266,
            maxOverflow: 50
        },
        generatedJSX: ''
    };

    // ==================== DOM References ====================
    var dom = {};

    function initDOM() {
        dom.dropZone = document.getElementById('dropZone');
        dom.fileInput = document.getElementById('fileInput');
        dom.fileInfo = document.getElementById('fileInfo');
        dom.fileName = document.getElementById('fileName');
        dom.fileSize = document.getElementById('fileSize');
        dom.fileParaCount = document.getElementById('fileParaCount');
        dom.btnReupload = document.getElementById('btnReupload');

        dom.step2 = document.getElementById('step2');
        dom.contentTableBody = document.getElementById('contentTableBody');
        dom.btnAutoDetect = document.getElementById('btnAutoDetect');
        dom.btnResetStyles = document.getElementById('btnResetStyles');
        dom.btnAddEntry = document.getElementById('btnAddEntry');

        dom.bottomSection = document.getElementById('bottomSection');
        dom.cfgTemplatePath = document.getElementById('cfgTemplatePath');
        dom.cfgOutputName = document.getElementById('cfgOutputName');
        dom.cfgFrameX = document.getElementById('cfgFrameX');
        dom.cfgFrameY = document.getElementById('cfgFrameY');
        dom.cfgFrameW = document.getElementById('cfgFrameW');
        dom.cfgFrameH = document.getElementById('cfgFrameH');
        dom.cfgMaxOverflow = document.getElementById('cfgMaxOverflow');
        dom.cfgStyleList = document.getElementById('cfgStyleList');
        dom.fallbackList = document.getElementById('fallbackList');
        dom.btnAddFallback = document.getElementById('btnAddFallback');

        dom.btnGenerate = document.getElementById('btnGenerate');
        dom.btnCopy = document.getElementById('btnCopy');
        dom.btnDownload = document.getElementById('btnDownload');
        dom.codePreview = document.getElementById('codePreview');
        dom.codeStats = document.getElementById('codeStats');

        dom.btnHelp = document.getElementById('btnHelp');
        dom.helpModal = document.getElementById('helpModal');
        dom.toast = document.getElementById('toast');
    }

    // ==================== Manual Save Modal DOM ====================
    dom.manualSaveModal = document.getElementById('manualSaveModal');
    dom.manualSaveClose = document.getElementById('manualSaveClose');
    dom.manualSaveName = document.getElementById('manualSaveName');
    dom.manualSaveDirect = document.getElementById('manualSaveDirect');
    dom.manualSaveCopy = document.getElementById('manualSaveCopy');
    dom.manualSaveCode = document.getElementById('manualSaveCode');

    // ==================== Event Binding ====================
    function bindEvents() {
        // File upload
        dom.dropZone.addEventListener('click', function () {
            dom.fileInput.click();
        });
        dom.dropZone.addEventListener('dragover', function (e) {
            e.preventDefault();
            dom.dropZone.classList.add('dragover');
        });
        dom.dropZone.addEventListener('dragleave', function () {
            dom.dropZone.classList.remove('dragover');
        });
        dom.dropZone.addEventListener('drop', function (e) {
            e.preventDefault();
            dom.dropZone.classList.remove('dragover');
            if (e.dataTransfer.files.length > 0) {
                handleFile(e.dataTransfer.files[0]);
            }
        });
        dom.fileInput.addEventListener('change', function () {
            if (this.files.length > 0) {
                handleFile(this.files[0]);
            }
        });
        dom.btnReupload.addEventListener('click', function () {
            resetUpload();
        });

        // Style actions
        dom.btnAutoDetect.addEventListener('click', autoDetectStyles);
        dom.btnResetStyles.addEventListener('click', resetStyles);
        dom.btnAddEntry.addEventListener('click', addEmptyEntry);

        // Config changes
        dom.cfgTemplatePath.addEventListener('change', function () {
            state.config.templatePath = this.value;
        });
        dom.cfgOutputName.addEventListener('change', function () {
            state.config.outputName = this.value;
        });
        dom.cfgFrameX.addEventListener('change', function () {
            state.config.frameX = parseInt(this.value) || 0;
        });
        dom.cfgFrameY.addEventListener('change', function () {
            state.config.frameY = parseInt(this.value) || 0;
        });
        dom.cfgFrameW.addEventListener('change', function () {
            state.config.frameW = parseInt(this.value) || 1;
        });
        dom.cfgFrameH.addEventListener('change', function () {
            state.config.frameH = parseInt(this.value) || 1;
        });
        dom.cfgMaxOverflow.addEventListener('change', function () {
            state.config.maxOverflow = parseInt(this.value) || 50;
        });
        dom.cfgStyleList.addEventListener('change', function () {
            updateStyleList();
            renderContentTable();
        });
        dom.btnAddFallback.addEventListener('click', function () {
            state.fallbacks.push({ from: '', to: '' });
            renderFallbackList();
        });

        // Generate
        dom.btnGenerate.addEventListener('click', generateJSX);
        dom.btnCopy.addEventListener('click', copyJSX);
        dom.btnDownload.addEventListener('click', downloadJSX);

        // Manual save modal
        dom.manualSaveClose.addEventListener('click', function () {
            dom.manualSaveModal.style.display = 'none';
        });
        dom.manualSaveDirect.addEventListener('click', function (e) {
            // The anchor's href is set when the modal opens; just close the
            // modal — the browser will navigate the new tab.
            dom.manualSaveModal.style.display = 'none';
        });
        dom.manualSaveCopy.addEventListener('click', function () {
            dom.manualSaveCode.select();
            fallbackCopy();
            showToast('已复制代码到剪贴板', 'success');
        });
        dom.manualSaveModal.addEventListener('click', function (e) {
            if (e.target === dom.manualSaveModal) {
                dom.manualSaveModal.style.display = 'none';
            }
        });

        // Help
        dom.btnHelp.addEventListener('click', function () {
            dom.helpModal.style.display = 'flex';
        });
        dom.helpModal.addEventListener('click', function (e) {
            if (e.target === dom.helpModal) {
                dom.helpModal.style.display = 'none';
            }
        });
    }

    // ==================== File Handling ====================
    function handleFile(file) {
        var ext = file.name.split('.').pop().toLowerCase();
        
        dom.fileName.textContent = file.name;
        dom.fileSize.textContent = formatFileSize(file.size);
        dom.fileParaCount.textContent = '';
        
        if (ext === 'rtf') {
            var reader = new FileReader();
            reader.onload = function (e) {
                try {
                    state.paragraphs = RTFParser.parse(e.target.result);
                    onParseComplete(file);
                } catch (err) {
                    showToast('RTF 解析失败: ' + err.message, 'error');
                }
            };
            reader.onerror = function () {
                showToast('文件读取失败', 'error');
            };
            reader.readAsText(file);
        } else if (ext === 'docx') {
            DOCXParser.parse(file)
                .then(function (paragraphs) {
                    state.paragraphs = paragraphs;
                    onParseComplete(file);
                })
                .catch(function (err) {
                    showToast('DOCX 解析失败: ' + err.message, 'error');
                });
        } else {
            showToast('不支持的文件格式: .' + ext + '，请上传 .rtf 或 .docx 文件', 'error');
        }
    }

    function onParseComplete(file) {
        // Auto-set output filename based on input
        var baseName = file.name.replace(/\.(rtf|docx)$/i, '');
        state.config.outputName = baseName + '.indd';
        dom.cfgOutputName.value = state.config.outputName;

        // Try to parse as instruction document first
        var instructionParsed = tryParseInstructions(state.paragraphs);

        if (instructionParsed) {
            // Instruction document: text and styles extracted from instructions
            state.content = instructionParsed;
            showToast('检测到指令文档，已自动提取文本和样式', 'success');
        } else {
            // Regular content document: auto-detect styles
            state.content = state.paragraphs.map(function (p) {
                return {
                    text: p.text,
                    style: detectStyle(p.text)
                };
            });
        }

        dom.fileParaCount.textContent = state.content.length + ' 段';
        
        // Show step 2 and bottom section
        dom.dropZone.style.display = 'none';
        dom.fileInfo.style.display = 'flex';
        dom.step2.style.display = 'block';
        dom.bottomSection.style.display = 'grid';

        // Initialize config UI
        syncConfigToUI();
        renderStyleListTextarea();
        renderFallbackList();

        // Render content table
        renderContentTable();

        showToast('解析完成，共 ' + state.content.length + ' 段内容', 'success');
    }

    /**
     * Try to parse paragraphs as instruction-style document.
     * Instruction format: "N. 插入文本 「text」 应用段落样式 「style」"
     * Also handles: "N. 换行" (skip), and variations with different quote styles.
     * @returns {Array|null} Content array if parsed as instructions, null otherwise
     */
    function tryParseInstructions(paragraphs) {
        if (!paragraphs || paragraphs.length === 0) return null;

        // Check if at least 30% of non-empty lines match instruction pattern
        var instructionCount = 0;
        var totalNonEmpty = 0;

        for (var i = 0; i < paragraphs.length; i++) {
            var text = paragraphs[i].text.trim();
            if (!text) continue;
            totalNonEmpty++;

            if (isInstructionLine(text)) {
                instructionCount++;
            }
        }

        if (totalNonEmpty === 0 || instructionCount / totalNonEmpty < 0.3) {
            return null; // Not an instruction document
        }

        // Parse as instructions
        var content = [];
        for (var j = 0; j < paragraphs.length; j++) {
            var line = paragraphs[j].text.trim();
            if (!line) continue;

            var parsed = parseInstructionLine(line);
            if (parsed) {
                content.push(parsed);
            }
            // Skip "换行" lines and other non-content instructions
        }

        return content.length > 0 ? content : null;
    }

    /**
     * Check if a line matches the instruction pattern
     */
    function isInstructionLine(text) {
        // Pattern: "N. 插入文本..." or "插入文本..."
        // Also matches: "N. 换行"
        if (/^[\d]+\.\s*插入文本/.test(text)) return true;
        if (/^[\d]+\.\s*换行/.test(text)) return true;
        if (text.indexOf('插入文本') !== -1 && text.indexOf('段落样式') !== -1) return true;
        return false;
    }

    /**
     * Parse a single instruction line to extract text content and style name
     * Format: "N. 插入文本 「text」 应用段落样式 「style」"
     * Also handles various quote styles: 「」, "", "", '', '', ＂＂
     */
    function parseInstructionLine(text) {
        // Skip "换行" lines
        if (/换行/.test(text) && text.indexOf('插入文本') === -1) {
            return null;
        }

        // Extract text content between first pair of quotes
        // Try various quote styles
        var textMatch = null;
        var styleMatch = null;

        // Pattern: 插入文本 <quote>text<quote> ... 段落样式 <quote>style<quote>
        // Quote chars: 「」 "" "" '' ＂＂ or any combination
        var quoteChars = ['[「『"' + String.fromCharCode(0x201C) + String.fromCharCode(0x300C) + ']', 
                          '[」』"' + String.fromCharCode(0x201D) + String.fromCharCode(0x300D) + ']'];
        
        // Try to extract text and style using regex
        // 插入文本 followed by optional space/colon, then quoted text
        // 应用段落样式 followed by optional space/colon, then quoted style
        var patterns = [
            // 「text」 应用段落样式「style」
            /插入文本\s*[「『"' + String.fromCharCode(0x201C) + String.fromCharCode(0x300C) + ']([^」』"' + String.fromCharCode(0x201D) + String.fromCharCode(0x300D) + ']*)[」』"' + String.fromCharCode(0x201D) + String.fromCharCode(0x300D) + ']\s*应用段落样式\s*[「『"' + String.fromCharCode(0x201C) + String.fromCharCode(0x300C) + ']([^」』"' + String.fromCharCode(0x201D) + String.fromCharCode(0x300D) + ']*)[」』"' + String.fromCharCode(0x201D) + String.fromCharCode(0x300D) + ']/
        ];

        for (var p = 0; p < patterns.length; p++) {
            var match = text.match(patterns[p]);
            if (match) {
                return {
                    text: match[1].trim(),
                    style: match[2].trim()
                };
            }
        }

        // Fallback: try to extract using simpler patterns
        // Find "插入文本" and then grab text between any matching quotes
        var insertIdx = text.indexOf('插入文本');
        if (insertIdx === -1) return null;

        var afterInsert = text.substring(insertIdx + 4);
        
        // Find the first quote character
        var openQuotes = '「『"' + String.fromCharCode(0x201C) + String.fromCharCode(0x300C) + '"';
        var closeQuotes = '」』"' + String.fromCharCode(0x201D) + String.fromCharCode(0x300D) + '"';

        var textStart = -1;
        var textEnd = -1;
        var openChar = '';

        for (var i = 0; i < afterInsert.length; i++) {
            if (textStart === -1 && openQuotes.indexOf(afterInsert[i]) !== -1) {
                textStart = i + 1;
                openChar = afterInsert[i];
                // Find matching close quote
                var closeChar = closeQuotes[openQuotes.indexOf(afterInsert[i])];
                for (var j = i + 1; j < afterInsert.length; j++) {
                    if (afterInsert[j] === closeChar) {
                        textEnd = j;
                        break;
                    }
                }
                break;
            }
        }

        if (textStart === -1 || textEnd === -1) return null;

        var extractedText = afterInsert.substring(textStart, textEnd).trim();

        // Find style name
        var styleIdx = afterInsert.indexOf('段落样式');
        if (styleIdx === -1) {
            // No style specified, use auto-detect
            return {
                text: extractedText,
                style: detectStyle(extractedText)
            };
        }

        var afterStyle = afterInsert.substring(styleIdx + 4);
        var styleStart = -1;
        var styleEnd = -1;

        for (var k = 0; k < afterStyle.length; k++) {
            if (styleStart === -1 && openQuotes.indexOf(afterStyle[k]) !== -1) {
                styleStart = k + 1;
                var closeChar2 = closeQuotes[openQuotes.indexOf(afterStyle[k])];
                for (var m = k + 1; m < afterStyle.length; m++) {
                    if (afterStyle[m] === closeChar2) {
                        styleEnd = m;
                        break;
                    }
                }
                break;
            }
        }

        var extractedStyle = '';
        if (styleStart !== -1 && styleEnd !== -1) {
            extractedStyle = afterStyle.substring(styleStart, styleEnd).trim();
        } else {
            // No quotes around style, grab everything after 段落样式
            extractedStyle = afterStyle.trim();
        }

        return {
            text: extractedText,
            style: extractedStyle
        };
    }

    function resetUpload() {
        state.paragraphs = [];
        state.content = [];
        state.generatedJSX = '';
        
        dom.dropZone.style.display = 'block';
        dom.fileInfo.style.display = 'none';
        dom.step2.style.display = 'none';
        dom.bottomSection.style.display = 'none';
        dom.fileInput.value = '';
        
        dom.codePreview.innerHTML = '';
        dom.codeStats.textContent = '';
        dom.btnCopy.disabled = true;
        dom.btnDownload.disabled = true;
    }

    // ==================== Style Detection ====================
    function detectStyle(text) {
        // Chapter title: "主题X"
        if (/^主题[一二三四五六七八九十]/.test(text)) return '章节名';

        // Section title: number + space (e.g., "4  古诗文默写")
        if (/^\d+\s/.test(text) || /^\d+[\u2003\u2002\u3000\s]/.test(text)) return '正文一级标题';

        // Exam point title: "考点NN"
        if (/^考点\d+/.test(text)) return '语文正文二级标题';

        // Exam point description
        if (/^小学阶段/.test(text) || text.startsWith('考点说明')) return '考点说明';

        // Error point heading
        if (text === '易错点') return '易错点标题';

        // Error point body: "N. "
        if (/^\d+\.\s/.test(text)) return '易错点正文';

        // Practice heading
        if (text === '考点精炼' || text === '考点精练') return '考点精炼标题';

        // Practice body: "（N）" or "（YYYY年..."
        if (/^（\d{4}年/.test(text)) return '考点精炼正文';
        if (/^（\d+）/.test(text)) return '考点精炼正文';

        // Category heading: "一、" "二、" etc.
        if (/^[一二三四五六七八九十]+、/.test(text)) return '正文二级小标题';

        // Poem verse: contains ——
        if (text.indexOf('——') !== -1) return '正文';

        // Default
        return '正文';
    }

    function autoDetectStyles() {
        for (var i = 0; i < state.content.length; i++) {
            state.content[i].style = detectStyle(state.content[i].text);
        }
        renderContentTable();
        showToast('已自动检测 ' + state.content.length + ' 段样式', 'success');
    }

    function resetStyles() {
        for (var i = 0; i < state.content.length; i++) {
            state.content[i].style = '';
        }
        renderContentTable();
        showToast('已重置所有样式', 'info');
    }

    // ==================== Content Table ====================
    function renderContentTable() {
        var html = '';
        for (var i = 0; i < state.content.length; i++) {
            var entry = state.content[i];
            html += '<tr data-index="' + i + '">';
            html += '<td class="col-index">' + (i + 1) + '</td>';
            html += '<td class="text-cell"><input type="text" value="' + escapeHTML(entry.text) + '" data-field="text" data-index="' + i + '"></td>';
            html += '<td class="style-cell">' + buildStyleSelect(entry.style, i) + '</td>';
            html += '<td class="action-cell">';
            html += '<button class="btn-icon" data-action="up" data-index="' + i + '" title="上移">&#9650;</button>';
            html += '<button class="btn-icon" data-action="down" data-index="' + i + '" title="下移">&#9660;</button>';
            html += '<button class="btn-icon danger" data-action="delete" data-index="' + i + '" title="删除">&#215;</button>';
            html += '</td>';
            html += '</tr>';
        }
        dom.contentTableBody.innerHTML = html;
        bindTableEvents();
    }

    function buildStyleSelect(selected, index) {
        var html = '<select class="style-select" data-field="style" data-index="' + index + '">';
        html += '<option value="">- 选择样式 -</option>';
        for (var i = 0; i < state.styleList.length; i++) {
            var s = state.styleList[i];
            var sel = (s === selected) ? ' selected' : '';
            html += '<option value="' + escapeHTML(s) + '"' + sel + '>' + escapeHTML(s) + '</option>';
        }
        // If selected style is not in list, add it
        if (selected && state.styleList.indexOf(selected) === -1) {
            html += '<option value="' + escapeHTML(selected) + '" selected>' + escapeHTML(selected) + '</option>';
        }
        html += '</select>';
        return html;
    }

    function bindTableEvents() {
        // Text input changes
        var textInputs = dom.contentTableBody.querySelectorAll('input[data-field="text"]');
        for (var i = 0; i < textInputs.length; i++) {
            textInputs[i].addEventListener('change', function () {
                var idx = parseInt(this.dataset.index);
                state.content[idx].text = this.value;
            });
        }

        // Style select changes
        var styleSelects = dom.contentTableBody.querySelectorAll('select[data-field="style"]');
        for (var j = 0; j < styleSelects.length; j++) {
            styleSelects[j].addEventListener('change', function () {
                var idx = parseInt(this.dataset.index);
                state.content[idx].style = this.value;
            });
        }

        // Action buttons
        var actionBtns = dom.contentTableBody.querySelectorAll('button[data-action]');
        for (var k = 0; k < actionBtns.length; k++) {
            actionBtns[k].addEventListener('click', function () {
                var idx = parseInt(this.dataset.index);
                var action = this.dataset.action;
                handleRowAction(action, idx);
            });
        }
    }

    function handleRowAction(action, index) {
        switch (action) {
            case 'delete':
                state.content.splice(index, 1);
                renderContentTable();
                break;
            case 'up':
                if (index > 0) {
                    var temp = state.content[index];
                    state.content[index] = state.content[index - 1];
                    state.content[index - 1] = temp;
                    renderContentTable();
                }
                break;
            case 'down':
                if (index < state.content.length - 1) {
                    var temp2 = state.content[index];
                    state.content[index] = state.content[index + 1];
                    state.content[index + 1] = temp2;
                    renderContentTable();
                }
                break;
        }
    }

    function addEmptyEntry() {
        state.content.push({ text: '', style: '' });
        renderContentTable();
        // Scroll to bottom
        var wrapper = dom.contentTableBody.closest('.content-table-wrapper');
        if (wrapper) {
            wrapper.scrollTop = wrapper.scrollHeight;
        }
    }

    // ==================== Style List ====================
    function renderStyleListTextarea() {
        dom.cfgStyleList.value = state.styleList.join('\n');
    }

    function updateStyleList() {
        var lines = dom.cfgStyleList.value.split('\n');
        state.styleList = [];
        for (var i = 0; i < lines.length; i++) {
            var s = lines[i].trim();
            if (s) {
                state.styleList.push(s);
            }
        }
    }

    // ==================== Fallback List ====================
    function renderFallbackList() {
        var html = '';
        for (var i = 0; i < state.fallbacks.length; i++) {
            var fb = state.fallbacks[i];
            html += '<div class="fallback-item" data-index="' + i + '">';
            html += '<input type="text" placeholder="原样式名" value="' + escapeHTML(fb.from || '') + '" data-field="from" data-index="' + i + '">';
            html += '<span class="fallback-arrow">&rarr;</span>';
            html += '<input type="text" placeholder="回退样式名" value="' + escapeHTML(fb.to || '') + '" data-field="to" data-index="' + i + '">';
            html += '<button class="btn-icon danger" data-action="delete-fallback" data-index="' + i + '" title="删除">&#215;</button>';
            html += '</div>';
        }
        dom.fallbackList.innerHTML = html;

        // Bind events
        var inputs = dom.fallbackList.querySelectorAll('input');
        for (var j = 0; j < inputs.length; j++) {
            inputs[j].addEventListener('change', function () {
                var idx = parseInt(this.dataset.index);
                var field = this.dataset.field;
                state.fallbacks[idx][field] = this.value;
            });
        }

        var delBtns = dom.fallbackList.querySelectorAll('button[data-action="delete-fallback"]');
        for (var k = 0; k < delBtns.length; k++) {
            delBtns[k].addEventListener('click', function () {
                var idx = parseInt(this.dataset.index);
                state.fallbacks.splice(idx, 1);
                renderFallbackList();
            });
        }
    }

    // ==================== Config Sync ====================
    function syncConfigToUI() {
        dom.cfgTemplatePath.value = state.config.templatePath;
        dom.cfgOutputName.value = state.config.outputName;
        dom.cfgFrameX.value = state.config.frameX;
        dom.cfgFrameY.value = state.config.frameY;
        dom.cfgFrameW.value = state.config.frameW;
        dom.cfgFrameH.value = state.config.frameH;
        dom.cfgMaxOverflow.value = state.config.maxOverflow;
    }

    function syncUIToConfig() {
        state.config.templatePath = dom.cfgTemplatePath.value;
        state.config.outputName = dom.cfgOutputName.value;
        state.config.frameX = parseInt(dom.cfgFrameX.value) || 0;
        state.config.frameY = parseInt(dom.cfgFrameY.value) || 0;
        state.config.frameW = parseInt(dom.cfgFrameW.value) || 1;
        state.config.frameH = parseInt(dom.cfgFrameH.value) || 1;
        state.config.maxOverflow = parseInt(dom.cfgMaxOverflow.value) || 50;
        updateStyleList();
    }

    // ==================== JSX Generation ====================
    function generateJSX() {
        if (state.content.length === 0) {
            showToast('没有内容可生成', 'error');
            return;
        }

        // Sync UI to state
        syncUIToConfig();

        // Filter out empty entries
        var validContent = state.content.filter(function (e) {
            return e.text && e.text.trim();
        });

        if (validContent.length === 0) {
            showToast('所有内容为空，无法生成', 'error');
            return;
        }

        // Filter fallbacks
        var validFallbacks = state.fallbacks.filter(function (f) {
            return f.from && f.to;
        });

        var config = {
            templatePath: state.config.templatePath,
            outputName: state.config.outputName,
            frameX: state.config.frameX,
            frameY: state.config.frameY,
            frameW: state.config.frameW,
            frameH: state.config.frameH,
            maxOverflow: state.config.maxOverflow,
            fallbacks: validFallbacks
        };

        try {
            state.generatedJSX = JSXGenerator.generate(validContent, config);
            displayCode(state.generatedJSX);
            
            var sizeKB = (new Blob([state.generatedJSX]).size / 1024).toFixed(1);
            dom.codeStats.textContent = validContent.length + ' 段 · ' + sizeKB + ' KB';
            
            dom.btnCopy.disabled = false;
            dom.btnDownload.disabled = false;
            
            showToast('脚本生成完成，共 ' + validContent.length + ' 段内容', 'success');
        } catch (err) {
            showToast('生成失败: ' + err.message, 'error');
        }
    }

    function displayCode(code) {
        // Simple syntax highlighting
        var highlighted = highlightJSX(code);
        dom.codePreview.innerHTML = highlighted;
    }

    function highlightJSX(code) {
        // Escape HTML first
        var escaped = code
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // Highlight comments
        escaped = escaped.replace(/(\/\/[^\n]*)/g, '<span class="tk-comment">$1</span>');
        escaped = escaped.replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="tk-comment">$1</span>');
        
        // Highlight strings (be careful not to match inside comments)
        // Simple approach: highlight strings that are not inside span tags
        escaped = escaped.replace(/("(?:[^"\\]|\\.)*")/g, function (match) {
            if (match.indexOf('<span') !== -1) return match;
            return '<span class="tk-string">' + match + '</span>';
        });

        // Highlight keywords
        escaped = escaped.replace(/\b(var|function|if|else|for|while|return|try|catch|new|this|null|true|false|undefined)\b/g, 
            '<span class="tk-keyword">$1</span>');

        // Highlight numbers
        escaped = escaped.replace(/\b(\d+)\b/g, '<span class="tk-number">$1</span>');

        return escaped;
    }

    function copyJSX() {
        if (!state.generatedJSX) return;
        
        if (navigator.clipboard) {
            navigator.clipboard.writeText(state.generatedJSX).then(function () {
                showToast('已复制到剪贴板', 'success');
            }).catch(function () {
                fallbackCopy();
            });
        } else {
            fallbackCopy();
        }
    }

    function fallbackCopy() {
        var textarea = document.createElement('textarea');
        textarea.value = state.generatedJSX;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            showToast('已复制到剪贴板', 'success');
        } catch (e) {
            showToast('复制失败，请手动选择代码复制', 'error');
        }
        document.body.removeChild(textarea);
    }

    async function downloadJSX() {
        if (!state.generatedJSX) {
            showToast('请先生成脚本再下载', 'error');
            return;
        }

        var outputName = state.config.outputName.replace(/\.indd$/, '');
        var fileName = outputName + '.jsx';

        // Approach 1: File System Access API — opens a native Save As
        // dialog and writes directly to disk. Works in Chromium-based
        // webviews (Chrome, Edge, Electron, modern WebViews) and bypasses
        // sandbox restrictions on `download` attributes / blob URLs.
        if (typeof window.showSaveFilePicker === 'function') {
            try {
                var handle = await window.showSaveFilePicker({
                    suggestedName: fileName,
                    types: [{
                        description: 'InDesign ExtendScript',
                        accept: { 'text/plain': ['.jsx'] }
                    }]
                });
                var writable = await handle.createWritable();
                await writable.write(state.generatedJSX);
                await writable.close();
                showToast('已保存: ' + fileName, 'success');
                return;
            } catch (err) {
                if (err && err.name === 'AbortError') {
                    // User cancelled — silent.
                    return;
                }
                // Any other error falls through to the next approach.
            }
        }

        // Approach 2: Blob URL + <a download>. On a normal browser (GitHub
        // Pages, localhost in a real browser tab) the `download` attribute is
        // respected and the file saves with the correct name. This only fails
        // inside heavily sandboxed webviews (e.g. WorkBuddy's preview panel).
        try {
            var blob = new Blob([state.generatedJSX], { type: 'application/octet-stream;charset=utf-8' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            showToast('已下载: ' + fileName, 'success');
            setTimeout(function () {
                if (a.parentNode) a.parentNode.removeChild(a);
                URL.revokeObjectURL(url);
            }, 2000);
            return;
        } catch (e) {
            // fall through
        }

        // Approach 3: manual-save modal — always works, just not one-click.
        openManualSaveModal(fileName);
    }

    function openManualSaveModal(fileName) {
        // Build a data URL for the "open in new tab" anchor so it works even
        // when the server is unreachable.
        var bytes = stringToUtf8Bytes(state.generatedJSX);
        var base64 = bytesToBase64(bytes);
        var dataUrl = 'data:application/octet-stream;base64,' + base64;

        dom.manualSaveName.textContent = fileName;
        dom.manualSaveDirect.href = dataUrl;
        dom.manualSaveDirect.download = fileName;
        dom.manualSaveDirect.textContent = '直接下载 ' + fileName;
        dom.manualSaveCode.value = state.generatedJSX;
        dom.manualSaveModal.style.display = 'flex';
    }

    // Convert a JS string to a Uint8Array of UTF-8 bytes (safe for non-ASCII).
    function stringToUtf8Bytes(str) {
        if (typeof TextEncoder !== 'undefined') {
            return new TextEncoder().encode(str);
        }
        var escaped = unescape(encodeURIComponent(str));
        var bytes = new Uint8Array(escaped.length);
        for (var i = 0; i < escaped.length; i++) {
            bytes[i] = escaped.charCodeAt(i);
        }
        return bytes;
    }

    // Convert a Uint8Array to a base64 string.
    function bytesToBase64(bytes) {
        if (typeof btoa === 'function') {
            var bin = '';
            var chunk = 0x8000;
            for (var i = 0; i < bytes.length; i += chunk) {
                bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
            }
            return btoa(bin);
        }
        var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
        var out = '';
        var j = 0;
        while (j < bytes.length) {
            var b1 = bytes[j++];
            var b2 = j < bytes.length ? bytes[j++] : NaN;
            var b3 = j < bytes.length ? bytes[j++] : NaN;
            var c1 = b1 >> 2;
            var c2 = ((b1 & 3) << 4) | ((isNaN(b2) ? 0 : b2) >> 4);
            var c3 = isNaN(b2) ? 64 : (((b2 & 15) << 2) | ((isNaN(b3) ? 0 : b3) >> 6));
            var c4 = isNaN(b3) ? 64 : (b3 & 63);
            out += chars.charAt(c1) + chars.charAt(c2) +
                   (c3 === 64 ? '=' : chars.charAt(c3)) +
                   (c4 === 64 ? '=' : chars.charAt(c4));
        }
        return out;
    }

    // ==================== Utilities ====================
    function formatFileSize(bytes) {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }

    function escapeHTML(str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function showToast(message, type) {
        dom.toast.textContent = message;
        dom.toast.style.display = 'block';
        
        if (type === 'error') {
            dom.toast.style.background = '#E74C3C';
        } else if (type === 'success') {
            dom.toast.style.background = '#27AE60';
        } else {
            dom.toast.style.background = '#2C3E50';
        }
        
        clearTimeout(showToast._timer);
        showToast._timer = setTimeout(function () {
            dom.toast.style.display = 'none';
        }, 3000);
    }

    // ==================== Init ====================
    document.addEventListener('DOMContentLoaded', function () {
        initDOM();
        bindEvents();
    });

})();
