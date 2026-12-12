/* World News English — daily news with Arabic translation, pronunciation and word cards. */
(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const articlesEl = $("#articles");
  const dateSelect = $("#dateSelect");
  const toggleAr = $("#toggleAr");
  const card = $("#card");
  const cardBody = $("#cardBody");
  const overlay = $("#overlay");

  let wordMap = {};      // lowercased form -> {key, entry}
  let activeWordEl = null;

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- Speech (American English) ---------- */
  const hasTTS = "speechSynthesis" in window;
  const voiceSelect = $("#voiceSelect");
  const voiceNote = $("#voiceNote");
  let usVoice = null;
  let enVoices = [];
  let currentAudio = null;

  function showNote(html) {
    if (!voiceNote) return;
    voiceNote.innerHTML = html;
    voiceNote.hidden = !html;
  }

  // Higher score = clearer voice. Only English voices are ever used.
  function voiceScore(v) {
    let s = 0;
    if (/^en[-_]US/i.test(v.lang)) s += 100;
    else if (/^en[-_](GB|CA|AU)/i.test(v.lang)) s += 40;
    if (/natural|neural|online|premium|enhanced/i.test(v.name)) s += 50;
    if (/Google US English/i.test(v.name)) s += 45;
    if (/Samantha|Ava|Allison|Aria|Jenny|Guy|Michelle|Zira|Alex/i.test(v.name)) s += 30;
    if (/compact|novelty|Albert|Bad News|Bells|Boing|Bubbles|Cellos|Jester|Organ|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy|Superstar|Grandma|Grandpa|eSpeak/i.test(v.name)) s -= 80;
    return s;
  }

  function loadVoices() {
    if (!hasTTS) return;
    const all = speechSynthesis.getVoices();
    enVoices = all.filter((v) => /^en([-_]|$)/i.test(v.lang)).sort((a, b) => voiceScore(b) - voiceScore(a));
    let saved = null;
    try { saved = localStorage.getItem("voiceURI"); } catch (e) {}
    usVoice = enVoices.find((v) => v.voiceURI === saved) || enVoices[0] || null;
    if (voiceSelect) {
      voiceSelect.innerHTML = enVoices.length
        ? enVoices.map((v, i) => `<option value="${i}">${esc(v.name)} (${esc(v.lang)})</option>`).join("")
        : '<option value="">لا يوجد صوت إنجليزي</option>';
      if (usVoice) voiceSelect.value = String(enVoices.indexOf(usVoice));
    }
    if (all.length && !enVoices.length) {
      showNote("جهازك لا يحتوي على صوت إنجليزي، لذلك قد يكون النطق غير مفهوم. أضف صوتًا إنجليزيًا (أمريكيًا) من إعدادات الجهاز: <b>الإعدادات ← تسهيلات الاستخدام ← المحتوى المنطوق ← الأصوات</b> في الآيفون، أو <b>الإعدادات ← الوقت واللغة ← الكلام</b> في ويندوز. أو افتح الموقع في متصفح Chrome.");
    } else {
      showNote("");
    }
  }
  if (hasTTS) {
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
    setTimeout(loadVoices, 800);
  }
  if (voiceSelect) {
    voiceSelect.addEventListener("change", () => {
      usVoice = enVoices[Number(voiceSelect.value)] || usVoice;
      try { if (usVoice) localStorage.setItem("voiceURI", usVoice.voiceURI); } catch (e) {}
      speak("Hello! This is how I sound. Welcome to World News English.", 0.95);
    });
  }

  function stopAll() {
    if (hasTTS) speechSynthesis.cancel();
    if (currentAudio) { currentAudio.pause(); currentAudio = null; }
    document.querySelectorAll(".playing").forEach((b) => b.classList.remove("playing"));
  }

  // text can be a string or an array of sentences (spoken one after another:
  // long single utterances get cut off in Chrome).
  function speak(text, rate, btn) {
    if (!hasTTS) {
      showNote("المتصفح لا يدعم النطق الصوتي. جرّب Chrome أو Safari.");
      return;
    }
    stopAll();
    if (!usVoice) loadVoices();
    const parts = Array.isArray(text) ? text : [text];
    if (btn) btn.classList.add("playing");
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      u.lang = usVoice ? usVoice.lang : "en-US";
      if (usVoice) u.voice = usVoice;
      u.rate = rate || 0.95;
      if (i === parts.length - 1 && btn) u.onend = u.onerror = () => btn.classList.remove("playing");
      speechSynthesis.speak(u);
    });
  }

  /* ---------- Real human recordings for single words ----------
     Uses the free Dictionary API (works on GitHub Pages; falls back to the
     device voice anywhere it is blocked). */
  const audioCache = {};
  async function findRecording(word) {
    const w = word.toLowerCase().trim();
    if (!/^[a-z'-]+$/.test(w)) return null;
    if (w in audioCache) return audioCache[w];
    try {
      const r = await fetch("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(w));
      if (!r.ok) throw 0;
      const data = await r.json();
      const list = [];
      data.forEach((e) => (e.phonetics || []).forEach((p) => p.audio && list.push(p.audio)));
      const url = list.find((a) => /-us\.mp3/i.test(a)) || list.find((a) => /-uk\.mp3/i.test(a)) || list[0] || null;
      audioCache[w] = url ? url.replace(/^\/\//, "https://") : null;
    } catch (e) {
      audioCache[w] = null;
    }
    return audioCache[w];
  }
  function playRecording(url, btn) {
    stopAll();
    return new Promise((resolve, reject) => {
      const a = new Audio(url);
      currentAudio = a;
      if (btn) btn.classList.add("playing");
      a.onended = () => { if (btn) btn.classList.remove("playing"); resolve(); };
      a.onerror = () => { if (btn) btn.classList.remove("playing"); reject(); };
      a.play().catch((e) => { if (btn) btn.classList.remove("playing"); reject(e); });
    });
  }
  // Say a single word: human recording if available, otherwise the device voice.
  async function sayWord(word, btn) {
    const url = await findRecording(word);
    if (url) {
      try { await playRecording(url, btn); return true; } catch (e) {}
    }
    speak(word, 0.85, btn);
    return false;
  }

  /* ---------- Helpers ---------- */

  function normalize(w) {
    return w.toLowerCase().replace(/[’]/g, "'").replace(/'s$/, "").replace(/^'+|'+$/g, "");
  }

  function buildWordMap(articles) {
    wordMap = {};
    articles.forEach((a) => {
      Object.entries(a.vocab || {}).forEach(([key, entry]) => {
        const add = (f) => { const k = normalize(f); if (!wordMap[k]) wordMap[k] = { key, entry }; };
        add(key);
        key.split(/\s+/).forEach((part, i) => { if (i === 0) add(part); });
        (entry.forms || []).forEach(add);
      });
    });
  }

  function tokenize(sentence) {
    // Split into words and non-words, keep everything for display.
    return sentence.split(/([A-Za-z][A-Za-z'’-]*)/).map((part, i) =>
      i % 2 === 1 ? { word: part } : { text: part }
    );
  }

  function renderEnglish(sentence) {
    return tokenize(sentence)
      .map((t) => {
        if (t.text !== undefined) return esc(t.text);
        const n = normalize(t.word);
        const known = wordMap[n];
        return `<span class="w${known ? " vocab" : ""}" data-w="${esc(t.word)}" tabindex="0" role="button">${esc(t.word)}</span>`;
      })
      .join("");
  }

  /* ---------- Rendering ---------- */
  function renderDay(data) {
    buildWordMap(data.articles);
    if (!data.articles.length) {
      articlesEl.innerHTML = '<p class="empty">لا توجد أخبار لهذا اليوم.</p>';
      return;
    }
    articlesEl.innerHTML = data.articles
      .map((a, ai) => {
        const sentences = a.sentences
          .map(
            (s, si) => `
          <div class="sentence">
            <div class="en-line">
              <button class="icon-btn" data-say="${ai}:${si}" aria-label="استمع للجملة" title="استمع">🔊</button>
              <div class="en-text">${renderEnglish(s.en)}</div>
            </div>
            <div class="ar-line">${esc(s.ar)}</div>
          </div>`
          )
          .join("");
        const chips = Object.keys(a.vocab || {})
          .map((k) => `<button class="chip" data-key="${esc(k)}">${esc(k)}</button>`)
          .join("");
        let host = "";
        try { host = new URL(a.source).hostname.replace(/^www\./, ""); } catch (e) {}
        return `
        <article class="article" id="${esc(a.id)}">
          <div class="meta">
            <span class="tag">${esc(a.category_ar)} · <span class="en">${esc(a.category)}</span></span>
          </div>
          <h2 class="title-en">${renderEnglish(a.title)}</h2>
          <p class="title-ar">${esc(a.title_ar)}</p>
          ${sentences}
          <div class="article-actions">
            <button class="btn primary" data-readall="${ai}">▶ استمع للخبر كاملًا</button>
            <button class="btn" data-readall="${ai}" data-slow="1">🐢 ببطء</button>
            ${a.source ? `<a class="source" href="${esc(a.source)}" target="_blank" rel="noopener">المصدر: ${esc(host)}</a>` : ""}
          </div>
          ${chips ? `<div class="words"><h3>كلمات الخبر</h3><div class="chips">${chips}</div></div>` : ""}
        </article>`;
      })
      .join("");
    currentData = data;
  }

  let currentData = null;

  /* ---------- Word card ---------- */
  function exampleHtml(ex) {
    return `<div class="ex">
      <div class="en-line">
        <button class="icon-btn" data-speak="${esc(ex.en)}" aria-label="استمع">🔊</button>
        <div class="en-text">${esc(ex.en)}</div>
      </div>
      <div class="ar-line">${esc(ex.ar)}</div>
    </div>`;
  }

  function openCard(rawWord, forcedKey) {
    let found = null;
    if (forcedKey) {
      currentData.articles.some((a) => {
        if (a.vocab && a.vocab[forcedKey]) { found = { key: forcedKey, entry: a.vocab[forcedKey] }; return true; }
        return false;
      });
    } else {
      found = wordMap[normalize(rawWord)];
    }
    const display = found ? found.key : rawWord;
    const enc = encodeURIComponent(display);
    const q = display.toLowerCase().trim();
    const dicts = `
      <div class="dicts">
        <a class="dict wr" href="https://www.wordreference.com/enar/${encodeURIComponent(q)}" target="_blank" rel="noopener">
          <b>WordReference</b><span>المعاني بالعربي</span></a>
        <a class="dict lg" href="https://www.ldoceonline.com/search/english/direct/?q=${encodeURIComponent(q)}" target="_blank" rel="noopener">
          <b>Longman</b><span>النطق الأمريكي 🔊</span></a>
      </div>`;
    const links = `
      <div class="links">
        <a href="https://translate.google.com/?sl=en&tl=ar&text=${enc}" target="_blank" rel="noopener">ترجمة Google</a>
        <a href="https://dictionary.cambridge.org/dictionary/english-arabic/${encodeURIComponent(display.toLowerCase().replace(/\s+/g, "-"))}" target="_blank" rel="noopener">قاموس كامبريدج</a>
        <a href="https://youglish.com/pronounce/${enc}/english/us" target="_blank" rel="noopener">اسمعها في فيديوهات (YouGlish)</a>
      </div>`;

    if (found) {
      const e = found.entry;
      cardBody.innerHTML = `
        <p class="card-word">${esc(found.key)}</p>
        <div class="card-ipa" dir="ltr">${esc(e.ipa || "")} <span class="pos">${esc(e.pos || "")}</span></div>
        ${e.pron_ar ? `<div class="card-pron">النطق التقريبي: ${esc(e.pron_ar)}</div>` : ""}
        <div class="meaning">${esc(e.ar)}</div>
        <div class="speak-row">
          <button class="btn primary" data-word="${esc(found.key)}">🔊 استمع</button>
          <button class="btn" data-speak="${esc(found.key)}" data-slow="1">🐢 ببطء</button>
        </div>
        ${dicts}
        ${e.examples && e.examples.length ? `<div class="examples"><h4>أمثلة</h4>${e.examples.map(exampleHtml).join("")}</div>` : ""}
        ${links}`;
    } else {
      cardBody.innerHTML = `
        <p class="card-word">${esc(rawWord)}</p>
        <div class="speak-row">
          <button class="btn primary" data-word="${esc(rawWord)}">🔊 استمع</button>
          <button class="btn" data-speak="${esc(rawWord)}" data-slow="1">🐢 ببطء</button>
        </div>
        ${dicts}
        <p class="note">هذه الكلمة ليست ضمن كلمات اليوم. افتح WordReference لمعرفة معانيها، أو Longman لسماع نطقها.</p>
        ${links}`;
    }
    overlay.hidden = false;
    card.hidden = false;
    const mainBtn = cardBody.querySelector("[data-word]");
    sayWord(display, mainBtn).then((human) => {
      if (human && !card.hidden) {
        const tag = document.createElement("div");
        tag.className = "rec-tag";
        tag.textContent = "🎙️ نطق بصوت بشري حقيقي (أمريكي)";
        mainBtn.parentNode.after(tag);
      }
    });
  }

  function closeCard() {
    stopAll();
    card.hidden = true;
    overlay.hidden = true;
    if (activeWordEl) activeWordEl.classList.remove("active");
    activeWordEl = null;
  }

  /* ---------- Events ---------- */
  document.addEventListener("click", (ev) => {
    const t = ev.target;
    const w = t.closest(".w");
    if (w) {
      if (activeWordEl) activeWordEl.classList.remove("active");
      activeWordEl = w;
      w.classList.add("active");
      openCard(w.dataset.w);
      return;
    }
    const chip = t.closest(".chip");
    if (chip) { openCard(chip.dataset.key, chip.dataset.key); return; }

    const say = t.closest("[data-say]");
    if (say) {
      const [ai, si] = say.dataset.say.split(":").map(Number);
      speak(currentData.articles[ai].sentences[si].en, 0.95, say);
      return;
    }
    const wb = t.closest("[data-word]");
    if (wb) { sayWord(wb.dataset.word, wb); return; }
    const sp = t.closest("[data-speak]");
    if (sp) { speak(sp.dataset.speak, sp.dataset.slow ? 0.6 : 0.95, sp.classList.contains("icon-btn") ? sp : null); return; }

    const all = t.closest("[data-readall]");
    if (all) {
      const a = currentData.articles[Number(all.dataset.readall)];
      const text = [a.title + "."].concat(a.sentences.map((s) => s.en));
      speak(text, all.dataset.slow ? 0.7 : 0.95, all);
      return;
    }
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") closeCard();
    if ((ev.key === "Enter" || ev.key === " ") && ev.target.classList && ev.target.classList.contains("w")) {
      ev.preventDefault();
      ev.target.click();
    }
  });
  overlay.addEventListener("click", closeCard);
  $("#closeCard").addEventListener("click", closeCard);

  function applyArToggle() {
    document.body.classList.toggle("no-ar", !toggleAr.checked);
    try { localStorage.setItem("showAr", toggleAr.checked ? "1" : "0"); } catch (e) {}
  }
  try { if (localStorage.getItem("showAr") === "0") toggleAr.checked = false; } catch (e) {}
  toggleAr.addEventListener("change", applyArToggle);
  applyArToggle();

  /* ---------- Data loading ---------- */
  const embedded = window.__NEWS__ || null; // used by the single-file preview

  async function getIndex() {
    if (embedded) return { dates: Object.keys(embedded).sort().reverse() };
    const r = await fetch("news/index.json", { cache: "no-cache" });
    const j = await r.json();
    return { dates: j.dates.slice().sort().reverse() };
  }
  async function getDay(date) {
    if (embedded) return embedded[date];
    const r = await fetch(`news/${date}.json`, { cache: "no-cache" });
    return r.json();
  }

  function formatDate(d) {
    try {
      return new Date(d + "T12:00:00").toLocaleDateString("ar-SA-u-ca-gregory", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    } catch (e) { return d; }
  }

  async function loadDate(date) {
    articlesEl.innerHTML = '<p class="empty">جارٍ التحميل…</p>';
    try {
      renderDay(await getDay(date));
      history.replaceState(null, "", "#" + date);
    } catch (e) {
      articlesEl.innerHTML = '<p class="empty">تعذّر تحميل أخبار هذا اليوم.</p>';
    }
  }

  (async function init() {
    try {
      const { dates } = await getIndex();
      dateSelect.innerHTML = dates.map((d) => `<option value="${d}">${formatDate(d)}</option>`).join("");
      const fromHash = location.hash.slice(1);
      const start = dates.includes(fromHash) ? fromHash : dates[0];
      dateSelect.value = start;
      dateSelect.addEventListener("change", () => loadDate(dateSelect.value));
      await loadDate(start);
    } catch (e) {
      articlesEl.innerHTML = '<p class="empty">تعذّر تحميل قائمة الأخبار. إن كنت تفتح الملف مباشرة من جهازك، ارفعه إلى GitHub Pages أو شغّل خادمًا محليًا.</p>';
    }
  })();
})();
