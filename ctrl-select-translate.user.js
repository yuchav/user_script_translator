// ==UserScript==
// @name         Ctrl Select Translator (ZH <-> EN)
// @namespace    https://example.local/
// @version      1.1.0
// @description  Hold Ctrl and select text to translate Chinese<->English, show result at top-right with speech and vocabulary button.
// @author       You
// @match        *://*/*
// @grant        GM_xmlhttpRequest
// @connect      translate.googleapis.com
// @run-at       document-end
// ==/UserScript==

(function () {
  "use strict";

  const PANEL_ID = "__ctrl_select_translate_panel__";
  const BOOK_PANEL_ID = "__ctrl_select_translate_book_panel__";
  const VOCAB_STORAGE_KEY = "__ctrl_select_translate_vocab_book__";
  const MAX_TEXT_LENGTH = 800;
  const UI_Z_INDEX = 2147483646;

  let lastSelectedText = "";
  let currentSourceText = "";
  let currentTranslatedText = "";
  let currentSourceLang = "zh-CN";
  let currentTargetLang = "en";

  function getVocabBook() {
    try {
      const raw = localStorage.getItem(VOCAB_STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function setVocabBook(items) {
    localStorage.setItem(VOCAB_STORAGE_KEY, JSON.stringify(items));
  }

  function removeFromVocabBookByIndex(index) {
    const vocabBook = getVocabBook();
    if (index < 0 || index >= vocabBook.length) {
      return;
    }
    vocabBook.splice(index, 1);
    setVocabBook(vocabBook);
  }

  function addToVocabBook(sourceText, translatedText, targetLang) {
    if (!sourceText || !translatedText) {
      return { ok: false, reason: "empty" };
    }

    const vocabBook = getVocabBook();
    const exists = vocabBook.some(
      (entry) =>
        entry?.sourceText === sourceText &&
        entry?.translatedText === translatedText &&
        entry?.targetLang === targetLang,
    );

    if (exists) {
      return { ok: false, reason: "duplicate" };
    }

    vocabBook.unshift({
      sourceText,
      translatedText,
      targetLang,
      createdAt: new Date().toISOString(),
    });

    setVocabBook(vocabBook);
    return { ok: true };
  }

  function hidePanel() {
    const panel = document.getElementById(PANEL_ID);
    if (panel) {
      panel.style.display = "none";
    }
    lastSelectedText = "";
    window.speechSynthesis?.cancel();
  }

  function hideBookPanel() {
    const panel = document.getElementById(BOOK_PANEL_ID);
    if (panel) {
      panel.style.display = "none";
    }
  }

  function formatBookDate(isoString) {
    if (!isoString) {
      return "";
    }
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    return date.toLocaleString();
  }

  function renderBookList() {
    const listEl = document.getElementById(`${BOOK_PANEL_ID}__list`);
    if (!listEl) {
      return;
    }

    const vocabBook = getVocabBook();
    listEl.innerHTML = "";

    if (!vocabBook.length) {
      const emptyEl = document.createElement("div");
      emptyEl.textContent = "生词本为空";
      emptyEl.style.cssText = "opacity: 0.8; font-size: 13px;";
      listEl.appendChild(emptyEl);
      return;
    }

    vocabBook.forEach((entry, index) => {
      const item = document.createElement("div");
      item.style.cssText =
        "padding: 8px; border: 1px solid rgba(255,255,255,0.14); border-radius: 8px; margin-bottom: 8px; background: rgba(255,255,255,0.04);";

      const sourceRow = document.createElement("div");
      sourceRow.style.cssText =
        "display: flex; align-items: flex-start; gap: 6px; margin-bottom: 4px;";

      const sourceSpeakBtn = document.createElement("button");
      sourceSpeakBtn.type = "button";
      sourceSpeakBtn.textContent = "🔊";
      sourceSpeakBtn.title = "朗读原文";
      sourceSpeakBtn.style.cssText =
        "cursor: pointer; border: none; border-radius: 6px; padding: 1px 6px; background: rgba(255,255,255,0.14); color: #fff; font-size: 12px; line-height: 1.2;";
      sourceSpeakBtn.addEventListener("click", () => {
        const sourceText = entry.sourceText ?? "";
        if (!sourceText) {
          return;
        }
        const sourceLang = String(entry.targetLang ?? "").startsWith("zh")
          ? "en-US"
          : "zh-CN";
        speak(sourceText, sourceLang);
      });

      const source = document.createElement("div");
      source.textContent = `原文：${entry.sourceText ?? ""}`;
      source.style.cssText =
        "font-size: 12px; opacity: 0.85; word-break: break-word; flex: 1;";

      const translatedRow = document.createElement("div");
      translatedRow.style.cssText =
        "display: flex; align-items: flex-start; gap: 6px; margin-bottom: 6px;";

      const translatedSpeakBtn = document.createElement("button");
      translatedSpeakBtn.type = "button";
      translatedSpeakBtn.textContent = "🔊";
      translatedSpeakBtn.title = "朗读译文";
      translatedSpeakBtn.style.cssText =
        "cursor: pointer; border: none; border-radius: 6px; padding: 1px 6px; background: rgba(255,255,255,0.14); color: #fff; font-size: 12px; line-height: 1.2;";
      translatedSpeakBtn.addEventListener("click", () => {
        const translatedText = entry.translatedText ?? "";
        if (!translatedText) {
          return;
        }
        speak(translatedText, entry.targetLang ?? "en");
      });

      const translated = document.createElement("div");
      translated.textContent = `译文：${entry.translatedText ?? ""}`;
      translated.style.cssText =
        "font-size: 13px; word-break: break-word; flex: 1;";

      const footer = document.createElement("div");
      footer.style.cssText =
        "display: flex; justify-content: space-between; align-items: center; gap: 8px;";

      const dateText = document.createElement("span");
      dateText.textContent = formatBookDate(entry.createdAt);
      dateText.style.cssText = "font-size: 11px; opacity: 0.7;";

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.textContent = "🗑 删除";
      deleteBtn.style.cssText =
        "cursor: pointer; border: none; border-radius: 6px; padding: 4px 8px; background: #7f1d1d; color: #fff; font-size: 12px;";
      deleteBtn.addEventListener("click", () => {
        removeFromVocabBookByIndex(index);
        renderBookList();
      });

      footer.appendChild(dateText);
      footer.appendChild(deleteBtn);

      sourceRow.appendChild(sourceSpeakBtn);
      sourceRow.appendChild(source);
      translatedRow.appendChild(translatedSpeakBtn);
      translatedRow.appendChild(translated);
      item.appendChild(sourceRow);
      item.appendChild(translatedRow);
      item.appendChild(footer);
      listEl.appendChild(item);
    });
  }

  function getBookPanel() {
    let panel = document.getElementById(BOOK_PANEL_ID);
    if (panel) {
      return panel;
    }

    panel = document.createElement("div");
    panel.id = BOOK_PANEL_ID;
    panel.style.cssText = [
      "position: fixed",
      "top: 86px",
      "right: 16px",
      "width: 420px",
      "max-width: calc(100vw - 32px)",
      "max-height: min(60vh, 560px)",
      "overflow: hidden",
      "background: rgba(20, 20, 24, 0.96)",
      "color: #fff",
      "padding: 12px",
      "border-radius: 10px",
      "box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35)",
      "font-size: 14px",
      "line-height: 1.5",
      `z-index: ${UI_Z_INDEX}`,
      "display: none",
      "backdrop-filter: blur(4px)",
    ].join(";");

    const head = document.createElement("div");
    head.style.cssText =
      "display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;";

    const title = document.createElement("div");
    title.textContent = "📖 生词本";
    title.style.cssText = "font-weight: 600;";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "✕";
    closeBtn.style.cssText =
      "cursor: pointer; border: none; border-radius: 6px; padding: 6px 10px; background: #374151; color: #fff; font-size: 12px;";
    closeBtn.addEventListener("click", hideBookPanel);

    const list = document.createElement("div");
    list.id = `${BOOK_PANEL_ID}__list`;
    list.style.cssText =
      "max-height: calc(min(60vh, 560px) - 56px); overflow: auto; padding-right: 2px;";

    head.appendChild(title);
    head.appendChild(closeBtn);
    panel.appendChild(head);
    panel.appendChild(list);
    document.documentElement.appendChild(panel);

    return panel;
  }

  function showBookPanel() {
    const panel = getBookPanel();
    renderBookList();
    panel.style.display = "block";
  }

  function isChineseText(text) {
    return /[\u3400-\u9FFF]/.test(text);
  }

  function isEnglishText(text) {
    return /[A-Za-z]/.test(text) && !isChineseText(text);
  }

  function decideTargetLang(text) {
    if (isChineseText(text)) {
      return "en";
    }
    if (isEnglishText(text)) {
      return "zh-CN";
    }
    return "en";
  }

  function gmRequest(url) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== "function") {
        reject(new Error("GM_xmlhttpRequest is not available."));
        return;
      }

      GM_xmlhttpRequest({
        method: "GET",
        url,
        headers: {
          Accept: "application/json, text/plain, */*",
        },
        onload: (response) => {
          if (response.status >= 200 && response.status < 300) {
            resolve(response.responseText);
            return;
          }
          reject(new Error(`Translation request failed: ${response.status}`));
        },
        onerror: () => reject(new Error("Translation request network error.")),
        ontimeout: () => reject(new Error("Translation request timeout.")),
      });
    });
  }

  async function translateText(text, targetLang) {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
      targetLang,
    )}&dt=t&q=${encodeURIComponent(text)}`;

    const raw = await gmRequest(url);
    const parsed = JSON.parse(raw);

    const segments = Array.isArray(parsed) ? parsed[0] : null;
    if (!Array.isArray(segments)) {
      throw new Error("Unexpected translation response format.");
    }

    const translated = segments
      .map((segment) => (Array.isArray(segment) ? segment[0] : ""))
      .join("")
      .trim();

    if (!translated) {
      throw new Error("Empty translation result.");
    }

    return translated;
  }

  function getPanel() {
    let panel = document.getElementById(PANEL_ID);
    if (panel) {
      return panel;
    }

    panel = document.createElement("div");
    panel.id = PANEL_ID;
    panel.style.cssText = [
      "position: fixed",
      "top: 16px",
      "right: 16px",
      "width: 360px",
      "max-width: calc(100vw - 32px)",
      "background: rgba(20, 20, 24, 0.95)",
      "color: #fff",
      "padding: 12px",
      "border-radius: 10px",
      "box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35)",
      "font-size: 14px",
      "line-height: 1.5",
      `z-index: ${UI_Z_INDEX}`,
      "display: none",
      "backdrop-filter: blur(4px)",
    ].join(";");

    const title = document.createElement("div");
    title.id = `${PANEL_ID}__title`;
    title.style.cssText = "font-weight: 600; margin-bottom: 6px;";

    const sourceRow = document.createElement("div");
    sourceRow.style.cssText =
      "display: flex; align-items: flex-start; gap: 6px; margin-bottom: 8px;";

    const sourceSpeakBtn = document.createElement("button");
    sourceSpeakBtn.type = "button";
    sourceSpeakBtn.id = `${PANEL_ID}__speak_source`;
    sourceSpeakBtn.textContent = "🔊";
    sourceSpeakBtn.title = "朗读原文";
    sourceSpeakBtn.style.cssText =
      "cursor: pointer; border: none; border-radius: 6px; padding: 2px 6px; background: rgba(255,255,255,0.14); color: #fff; font-size: 12px; line-height: 1.2;";
    sourceSpeakBtn.addEventListener("click", () => {
      if (!currentSourceText) {
        return;
      }
      speak(currentSourceText, currentSourceLang);
    });

    const source = document.createElement("div");
    source.id = `${PANEL_ID}__source`;
    source.style.cssText =
      "opacity: 0.8; font-size: 12px; word-break: break-word; flex: 1;";

    const resultRow = document.createElement("div");
    resultRow.style.cssText =
      "display: flex; align-items: flex-start; gap: 6px; margin-bottom: 10px;";

    const resultSpeakBtn = document.createElement("button");
    resultSpeakBtn.type = "button";
    resultSpeakBtn.id = `${PANEL_ID}__speak_translated`;
    resultSpeakBtn.textContent = "🔊";
    resultSpeakBtn.title = "朗读译文";
    resultSpeakBtn.style.cssText =
      "cursor: pointer; border: none; border-radius: 6px; padding: 2px 6px; background: rgba(255,255,255,0.14); color: #fff; font-size: 12px; line-height: 1.2;";
    resultSpeakBtn.addEventListener("click", () => {
      if (!currentTranslatedText) {
        return;
      }
      speak(currentTranslatedText, currentTargetLang);
    });

    const result = document.createElement("div");
    result.id = `${PANEL_ID}__result`;
    result.style.cssText = "word-break: break-word; flex: 1;";

    const status = document.createElement("div");
    status.id = `${PANEL_ID}__status`;
    status.style.cssText =
      "min-height: 18px; font-size: 12px; opacity: 0.9; margin-bottom: 8px; color: #f9a8d4;";

    const actions = document.createElement("div");
    actions.style.cssText =
      "display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap;";

    const addWordBtn = document.createElement("button");
    addWordBtn.type = "button";
    addWordBtn.id = `${PANEL_ID}__add_word`;
    addWordBtn.textContent = "📚 添加生词";
    addWordBtn.title = "添加到生词本";
    addWordBtn.style.cssText =
      "cursor: pointer; border: none; border-radius: 6px; padding: 6px 10px; background: #0f766e; color: #fff; font-size: 12px;";
    addWordBtn.addEventListener("click", () => {
      const statusEl = document.getElementById(`${PANEL_ID}__status`);
      const result = addToVocabBook(
        currentSourceText,
        currentTranslatedText,
        currentTargetLang,
      );

      if (!statusEl) {
        return;
      }

      if (result.ok) {
        statusEl.textContent = "✅ 已添加到生词本";
        return;
      }

      if (result.reason === "duplicate") {
        statusEl.textContent = "ℹ️ 该生词已在生词本中";
        return;
      }

      statusEl.textContent = "⚠️ 当前没有可添加的翻译结果";
    });

    const viewBookBtn = document.createElement("button");
    viewBookBtn.type = "button";
    viewBookBtn.id = `${PANEL_ID}__view_book`;
    viewBookBtn.textContent = "📖 生词本";
    viewBookBtn.title = "查看生词本";
    viewBookBtn.style.cssText =
      "cursor: pointer; border: none; border-radius: 6px; padding: 6px 10px; background: #1d4ed8; color: #fff; font-size: 12px;";
    viewBookBtn.addEventListener("click", showBookPanel);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "✕";
    closeBtn.title = "关闭";
    closeBtn.style.cssText =
      "cursor: pointer; border: none; border-radius: 6px; padding: 6px 10px; background: #374151; color: #fff; font-size: 12px;";
    closeBtn.addEventListener("click", hidePanel);

    actions.appendChild(addWordBtn);
    actions.appendChild(viewBookBtn);
    actions.appendChild(closeBtn);

    panel.appendChild(title);
    sourceRow.appendChild(sourceSpeakBtn);
    sourceRow.appendChild(source);
    resultRow.appendChild(resultSpeakBtn);
    resultRow.appendChild(result);
    panel.appendChild(sourceRow);
    panel.appendChild(resultRow);
    panel.appendChild(status);
    panel.appendChild(actions);
    document.documentElement.appendChild(panel);

    return panel;
  }

  function updatePanel({ title, source, result, visible = true }) {
    const panel = getPanel();
    const titleEl = document.getElementById(`${PANEL_ID}__title`);
    const sourceEl = document.getElementById(`${PANEL_ID}__source`);
    const resultEl = document.getElementById(`${PANEL_ID}__result`);
    const statusEl = document.getElementById(`${PANEL_ID}__status`);

    if (!titleEl || !sourceEl || !resultEl || !statusEl) {
      return;
    }

    titleEl.textContent = title;
    sourceEl.textContent = source;
    resultEl.textContent = result;
    statusEl.textContent = "";
    panel.style.display = visible ? "block" : "none";
  }

  function speak(text, lang) {
    if (!("speechSynthesis" in window)) {
      alert("当前浏览器不支持语音朗读。");
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang.toLowerCase().startsWith("zh") ? "zh-CN" : "en-US";
    utterance.rate = 1;
    utterance.pitch = 1;

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  async function handleSelectionTranslate(selectedText) {
    const trimmedText = selectedText.trim().slice(0, MAX_TEXT_LENGTH);
    if (!trimmedText) {
      return;
    }

    if (trimmedText === lastSelectedText) {
      return;
    }

    lastSelectedText = trimmedText;
    currentSourceText = trimmedText;
    currentTranslatedText = "";
    const targetLang = decideTargetLang(trimmedText);
    currentSourceLang = targetLang.startsWith("zh") ? "en-US" : "zh-CN";
    currentTargetLang = targetLang;

    const langLabel = targetLang.startsWith("zh") ? "中文" : "English";
    updatePanel({
      title: `翻译结果（→ ${langLabel}）`,
      source: `原文：${trimmedText}`,
      result: "翻译中...",
      visible: true,
    });

    try {
      const translated = await translateText(trimmedText, targetLang);
      currentTranslatedText = translated;
      updatePanel({
        title: `翻译结果（→ ${langLabel}）`,
        source: `原文：${trimmedText}`,
        result: translated,
        visible: true,
      });
    } catch (error) {
      currentTranslatedText = "";
      updatePanel({
        title: "翻译失败",
        source: `原文：${trimmedText}`,
        result: error instanceof Error ? error.message : "未知错误",
        visible: true,
      });
    }
  }

  document.addEventListener(
    "mouseup",
    (event) => {
      if (!event.ctrlKey) {
        return;
      }

      const selection = window.getSelection();
      const selectedText = selection?.toString() ?? "";
      if (!selectedText.trim()) {
        return;
      }

      handleSelectionTranslate(selectedText);
    },
    true,
  );

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") {
        hidePanel();
        hideBookPanel();
      }
    },
    true,
  );
})();
