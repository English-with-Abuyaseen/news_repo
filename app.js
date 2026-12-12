/* World News English — daily simplified lessons, live world news, Arabic translation,
   pronunciation, word cards, and a saved-words list with review. */
(function () {
  "use strict";

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const articlesEl = $("#articles");
  const dateSelect = $("#dateSelect");
  const toggleAr = $("#toggleAr");
  const card = $("#card");
  const cardBody = $("#cardBody");
  const overlay = $("#overlay");

  let wordMap = {};      // lowercased form -> {key, entry}
  let activeWordEl = null;

  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  let toastT;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("on"), 2200);
  }

  /* ---------- Speech (American English) ---------- */
  const hasTTS = "speechSynthesis" in window;
  const voiceSelect = $("#voiceSelect");
  const voiceNote = $("#voiceNote");
  let usVoice = null;
  let enVoices = [];
  let currentAudio = null;
  let speechRun = 0;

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

  // Voice options (American English only):
  //   "auto"   = the best American voice available: a natural Microsoft/Apple voice if the device has one, otherwise Google's
  //   "google" = Google's online American voice
  //   a voiceURI = a specific American voice installed on the device
  let voiceMode = "auto";
  try { voiceMode = localStorage.getItem("voiceURI") || "auto"; } catch (e) {}
  let googleFailed = false;
  let naturalUS = null;

  // Natural American male voices: Microsoft's online voices in Edge, and Apple's voices on Mac/iPhone.
  const MALE = /\b(Andrew|Brian|Christopher|Eric|Guy|Roger|Steffan|Davis|Tony|Jason|Brandon|Jacob|Kai|Ryan|Alex|Aaron|Evan|Nathan|Tom|Fred|David|Mark|Ralph)\b/i;
  const ROBOTIC = /\b(David|Mark|Fred|Ralph|Zira)\b/i; // old Windows/Mac voices that sound mechanical
  const isMale = (v) => MALE.test(v.name);
  const isNatural = (v) => /natural|neural|online|premium|enhanced/i.test(v.name) || /\b(Alex|Evan|Nathan|Aaron|Tom)\b/.test(v.name);
  let naturalMale = null;

  function loadVoices() {
    const all = hasTTS ? speechSynthesis.getVoices() : [];
    enVoices = all.filter((v) => /^en[-_]US/i.test(v.lang)).sort((a, b) => voiceScore(b) - voiceScore(a));
    naturalMale = ["Andrew", "Brian", "Christopher", "Guy", "Eric"].map((n) => enVoices.find((v) => v.name.includes(n) && isNatural(v))).find(Boolean) ||
      enVoices.find((v) => isMale(v) && isNatural(v) && !ROBOTIC.test(v.name)) || null;
    naturalUS = naturalMale || enVoices.find((v) => isNatural(v) && !ROBOTIC.test(v.name)) || null;
    usVoice = enVoices.find((v) => v.voiceURI === voiceMode) || naturalUS || enVoices[0] || null;
    if (voiceSelect) {
      const label = (v) => `${isMale(v) ? "👨" : "👩"} ${v.name.replace(/^Microsoft |^Google /, "").replace(/\s*-\s*English \(United States\)/, "").replace(/ Online \(Natural\)/, " (طبيعي)")}`;
      voiceSelect.innerHTML =
        `<option value="auto">🇺🇸 ${naturalMale ? "👨 رجل أمريكي: " + esc(naturalMale.name.replace(/^Microsoft /, "").replace(/ Online \(Natural\).*/, "")) : "أمريكي: أفضل صوت متاح (Google)"}</option>` +
        '<option value="google">🇺🇸 👩 امرأة أمريكية: Google</option>' +
        enVoices.slice().sort((a, b) => (isMale(b) && isNatural(b)) - (isMale(a) && isNatural(a))).map((v) =>
          `<option value="${enVoices.indexOf(v)}">🇺🇸 ${esc(label(v))}</option>`).join("");
      const idx = enVoices.findIndex((v) => v.voiceURI === voiceMode);
      voiceSelect.value = voiceMode === "auto" || voiceMode === "google" ? voiceMode : idx >= 0 ? String(idx) : "auto";
    }
    // Tell the user once how to get a natural male voice when this browser has none.
    if (all.length && !naturalMale && !store.get("maleTipShown", false)) {
      showNote('🎙️ تريد صوت <b>رجل أمريكي طبيعي</b>؟ افتح الموقع في متصفح <b>Microsoft Edge</b> (مجاني على ويندوز وأندرويد والآيفون)، وسيختار الموقع تلقائيًا صوت Andrew أو Guy الأمريكي. في Mac والآيفون (Safari) يمكنك تنزيل صوت Evan أو Nathan من: الإعدادات ← تسهيلات الاستخدام ← المحتوى المنطوق ← الأصوات ← English (US). <button class="retry" data-closetip="1">إخفاء</button>');
    }
  }
  // Which engine to use right now: "google" or a device voice object.
  function currentEngine() {
    if (voiceMode === "google") return googleFailed && usVoice ? usVoice : "google";
    if (voiceMode === "auto") return naturalUS || (googleFailed && usVoice ? usVoice : "google");
    return enVoices.find((v) => v.voiceURI === voiceMode) || (googleFailed && usVoice ? usVoice : "google");
  }
  if (hasTTS) {
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
    setTimeout(loadVoices, 800);
  } else {
    loadVoices();
  }
  if (voiceSelect) {
    voiceSelect.addEventListener("change", () => {
      const v = voiceSelect.value;
      voiceMode = v === "auto" || v === "google" ? v : (enVoices[Number(v)] || {}).voiceURI || "auto";
      googleFailed = false;
      try { localStorage.setItem("voiceURI", voiceMode); } catch (e) {}
      showNote("");
      speak("Hello! This is how I sound. Welcome to World News English.", 0.95);
    });
  }

  function stopAll() {
    speechRun++;
    if (hasTTS) speechSynthesis.cancel();
    if (currentAudio) { currentAudio.pause(); currentAudio = null; }
    $$(".playing").forEach((b) => b.classList.remove("playing"));
    $$(".sentence.reading").forEach((s) => s.classList.remove("reading"));
  }

  // Google's voice accepts about 200 characters per request, so long sentences are cut at commas or spaces.
  function chunkText(text) {
    const out = [];
    let rest = String(text).trim();
    while (rest.length > 190) {
      let cut = Math.max(rest.lastIndexOf(", ", 190), rest.lastIndexOf("; ", 190));
      if (cut < 60) cut = rest.lastIndexOf(" ", 190);
      if (cut < 1) cut = 190;
      out.push(rest.slice(0, cut + 1).trim());
      rest = rest.slice(cut + 1).trim();
    }
    if (rest) out.push(rest);
    return out;
  }
  const googleUrl = (t) => "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en-US&q=" + encodeURIComponent(t);

  function speakGoogle(parts, rate, btn, onPart, run) {
    const chunks = [];
    parts.forEach((p, i) => chunkText(p).forEach((c) => chunks.push({ c, i })));
    const speed = Math.min(1.2, Math.max(0.5, (rate || 0.95) + 0.05));
    const make = (k) => {
      const a = new Audio(googleUrl(chunks[k].c));
      a.preload = "auto";
      a.playbackRate = speed;
      a.defaultPlaybackRate = speed;
      return a;
    };
    let k = 0;
    let nextAudio = chunks.length ? make(0) : null;
    const finish = () => {
      if (run !== speechRun) return;
      if (btn) btn.classList.remove("playing");
      if (onPart) onPart(-1);
    };
    const step = () => {
      if (run !== speechRun) return;
      if (k >= chunks.length) { finish(); return; }
      const { i } = chunks[k];
      if (onPart && (k === 0 || chunks[k - 1].i !== i)) onPart(i);
      const a = nextAudio;
      currentAudio = a;
      nextAudio = k + 1 < chunks.length ? make(k + 1) : null; // load the next piece while this one plays
      let failed = false;
      const fail = () => {
        if (failed || run !== speechRun) return;
        failed = true;
        // Google's voice is not reachable here: use the device voice for the rest.
        googleFailed = true;
        showNote("تعذّر الوصول إلى صوت Google الآن، فاستُخدم صوت جهازك. للحصول على صوت أوضح افتح الموقع في متصفح Edge أو Chrome.");
        speakDevice(parts.slice(i), rate, btn, onPart ? (j) => onPart(j < 0 ? -1 : j + i) : null, run);
      };
      a.onended = () => { k++; step(); };
      a.onerror = fail;
      a.playbackRate = speed;
      const p = a.play();
      if (p && p.catch) p.catch((e) => { if (e && e.name === "NotAllowedError") finish(); else fail(); });
    };
    step();
  }

  function speakDevice(parts, rate, btn, onPart, run, voice) {
    if (!hasTTS) {
      showNote("المتصفح لا يدعم النطق الصوتي. جرّب Chrome أو Safari.");
      if (btn) btn.classList.remove("playing");
      return;
    }
    if (!enVoices.length) loadVoices();
    const vc = voice || usVoice;
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      u.lang = "en-US";
      if (vc) { try { u.voice = vc; } catch (e) {} }
      u.rate = rate || 0.95;
      if (onPart) u.onstart = () => { if (run === speechRun) onPart(i); };
      if (i === parts.length - 1) {
        u.onend = u.onerror = () => {
          if (run !== speechRun) return;
          if (btn) btn.classList.remove("playing");
          if (onPart) onPart(-1);
        };
      }
      speechSynthesis.speak(u);
    });
  }

  // text can be a string or an array of sentences. onPart(i) is called as each part starts (-1 at the end).
  function speak(text, rate, btn, onPart) {
    stopAll();
    const run = speechRun;
    const parts = (Array.isArray(text) ? text : [text]).filter((p) => p && String(p).trim());
    if (!parts.length) return;
    if (btn) btn.classList.add("playing");
    const engine = currentEngine();
    if (engine === "google") speakGoogle(parts, rate, btn, onPart, run);
    else speakDevice(parts, rate, btn, onPart, run, engine);
  }

  /* ---------- Dictionary (free API): real recordings, IPA, definitions ---------- */
  const dictCache = {};
  function getDict(word) {
    const w = word.toLowerCase().trim();
    if (!/^[a-z'-]+$/.test(w)) return Promise.resolve(null);
    if (!(w in dictCache)) {
      dictCache[w] = fetch("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(w))
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
    }
    return dictCache[w];
  }
  async function findRecording(word) {
    const data = await getDict(word);
    if (!data) return null;
    const list = [];
    data.forEach((e) => (e.phonetics || []).forEach((p) => p.audio && list.push(p.audio)));
    const url = list.find((a) => /-us\.mp3/i.test(a)) || null; // American recordings only
    return url ? url.replace(/^\/\//, "https://") : null;
  }
  function dictIpa(data) {
    if (!data) return "";
    for (const e of data) {
      const us = (e.phonetics || []).find((p) => p.text && /-us\.mp3/i.test(p.audio || ""));
      if (us) return us.text;
    }
    for (const e of data) {
      if (e.phonetic) return e.phonetic;
      const p = (e.phonetics || []).find((x) => x.text);
      if (p) return p.text;
    }
    return "";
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

  /* ---------- Machine translation (free) ---------- */
  const trCache = new Map(Object.entries(store.get("trCache", {})));
  let trSaveT;
  function saveTr() {
    clearTimeout(trSaveT);
    trSaveT = setTimeout(() => store.set("trCache", Object.fromEntries(Array.from(trCache.entries()).slice(-1500))), 1000);
  }
  async function translate(text) {
    text = String(text || "").trim();
    if (!text) return "";
    if (trCache.has(text)) return trCache.get(text);
    let out = "";
    try {
      const r = await fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ar&dt=t&q=" + encodeURIComponent(text));
      if (!r.ok) throw new Error("gtx " + r.status);
      const j = await r.json();
      out = (j[0] || []).map((x) => x[0]).join("");
    } catch (e) {
      const r = await fetch("https://api.mymemory.translated.net/get?langpair=en%7Car&q=" + encodeURIComponent(text.slice(0, 480)));
      const j = await r.json();
      out = (j.responseData && j.responseData.translatedText) || "";
      if (/MYMEMORY WARNING|QUERY LENGTH/i.test(out)) throw new Error("quota");
    }
    if (out) { trCache.set(text, out); saveTr(); }
    return out;
  }
  // Small queue so a long list does not fire dozens of requests at once.
  const queue = [];
  let activeReq = 0;
  function enqueue(fn) {
    return new Promise((res, rej) => { queue.push({ fn, res, rej }); pump(); });
  }
  function pump() {
    while (activeReq < 3 && queue.length) {
      const job = queue.shift();
      activeReq++;
      job.fn().then(job.res, job.rej).finally(() => { activeReq--; pump(); });
    }
  }
  const trObserver = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => entries.forEach((e) => {
        if (e.isIntersecting) { trObserver.unobserve(e.target); fillTr(e.target); }
      }), { rootMargin: "400px 0px" })
    : null;
  async function fillTr(el) {
    if (el.dataset.done === "1" || el.dataset.busy === "1") return;
    el.dataset.busy = "1";
    if (!el.textContent) el.textContent = "…";
    try {
      el.textContent = await enqueue(() => translate(el.dataset.tr));
      el.dataset.done = "1";
    } catch (e) {
      el.innerHTML = '<button class="retry">تعذّرت الترجمة، اضغط لإعادة المحاولة</button>';
      el.querySelector("button").onclick = (ev) => { ev.stopPropagation(); el.textContent = ""; fillTr(el); };
    } finally {
      el.dataset.busy = "";
    }
  }
  function observeTr(root) {
    $$("[data-tr]", root).forEach((el) => (trObserver ? trObserver.observe(el) : fillTr(el)));
  }

  /* ---------- Saved words ---------- */
  let myWords = store.get("myWords", []);
  const savedKey = (w) => normalize(w);
  const isSaved = (w) => myWords.some((x) => x.key === savedKey(w));
  function saveWords() {
    store.set("myWords", myWords);
    const c = $("#wordCount");
    c.textContent = myWords.length;
    c.hidden = !myWords.length;
  }
  function markSaved() {
    $$(".w").forEach((el) => el.classList.toggle("saved", isSaved(el.dataset.w)));
  }

  /* ---------- Helpers ---------- */

  function normalize(w) {
    return String(w).toLowerCase().replace(/[’]/g, "'").replace(/'s$/, "").replace(/^'+|'+$/g, "");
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
    return String(sentence).split(/([A-Za-z][A-Za-z'’-]*)/).map((part, i) =>
      i % 2 === 1 ? { word: part } : { text: part }
    );
  }

  // highlight = mark the day's vocabulary (lessons only)
  function renderEnglish(sentence, highlight) {
    return tokenize(sentence)
      .map((t) => {
        if (t.text !== undefined) return esc(t.text);
        const n = normalize(t.word);
        const known = highlight !== false && wordMap[n];
        return `<span class="w${known ? " vocab" : ""}${isSaved(t.word) ? " saved" : ""}" data-w="${esc(t.word)}" tabindex="0" role="button">${esc(t.word)}</span>`;
      })
      .join("");
  }

  function fixText(t) {
    return String(t || "").replace(/\s+/g, " ").replace(/([a-z0-9][.!?]["”’)]?)([A-Z“"])/g, "$1 $2").trim();
  }
  function splitSentences(t) {
    if (!t) return [];
    let parts;
    if (window.Intl && Intl.Segmenter) {
      parts = Array.from(new Intl.Segmenter("en", { granularity: "sentence" }).segment(t)).map((s) => s.segment.trim());
    } else {
      parts = (t.match(/[^.!?]+(?:[.!?]+["”’)]*|$)/g) || [t]).map((s) => s.trim());
    }
    const out = [];
    parts.forEach((p) => {
      if (!p) return;
      const last = out[out.length - 1];
      if (last && (last.length < 25 || /\b(Mr|Mrs|Ms|Dr|St|No|Gen|Sen|Rep|Prof|U\.S|U\.K)\.$/.test(last))) out[out.length - 1] = last + " " + p;
      else out.push(p);
    });
    return out;
  }
  function stripHtml(html) {
    if (!html) return "";
    const doc = new DOMParser().parseFromString(String(html), "text/html");
    return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  }
  const timeFmt = (() => {
    try { return new Intl.DateTimeFormat("ar-u-ca-gregory-nu-latn", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
    catch (e) { return null; }
  })();
  function fmtTime(d) {
    if (!d || !timeFmt) return "";
    let s = String(d);
    if (/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(s)) s = s.replace(" ", "T") + "Z";
    const t = new Date(s);
    return isNaN(t) ? "" : timeFmt.format(t);
  }

  /* ---------- Rendering: daily lessons ---------- */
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
            <button class="btn shadow-btn" data-shadow="${ai}">🎙️ شادوينغ</button>
            <button class="btn" data-pdf="${ai}">📄 PDF</button>
            ${a.source ? `<a class="source" href="${esc(a.source)}" target="_blank" rel="noopener">المصدر: ${esc(host)}</a>` : ""}
          </div>
          ${chips ? `<div class="words"><h3>كلمات الخبر</h3><div class="chips">${chips}</div></div>` : ""}
        </article>`;
      })
      .join("");
    currentData = data;
  }

  let currentData = null;

  /* ---------- Live news (BBC, The Guardian, Al Jazeera, NPR) ---------- */
  const GUARDIAN_KEY = "test"; // free shared key; replace with your own free key from open-platform.theguardian.com
  const SOURCES = [
    { id: "g-world", name: "Guardian · العالم", type: "guardian", section: "world", rss: "https://www.theguardian.com/world/rss" },
    { id: "cnn", name: "CNN · آخر الأخبار", type: "cnn" },
    { id: "bbc", name: "BBC · العالم", type: "rss", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
    { id: "g-tech", name: "Guardian · تقنية", type: "guardian", section: "technology", rss: "https://www.theguardian.com/uk/technology/rss" },
    { id: "bbc-tech", name: "BBC · تقنية", type: "rss", url: "https://feeds.bbci.co.uk/news/technology/rss.xml" },
    { id: "g-sci", name: "Guardian · علوم", type: "guardian", section: "science", rss: "https://www.theguardian.com/science/rss" },
    { id: "bbc-health", name: "BBC · صحة", type: "rss", url: "https://feeds.bbci.co.uk/news/health/rss.xml" },
    { id: "g-biz", name: "Guardian · اقتصاد", type: "guardian", section: "business", rss: "https://www.theguardian.com/uk/business/rss" },
    { id: "g-sport", name: "Guardian · رياضة", type: "guardian", section: "sport", rss: "https://www.theguardian.com/uk/sport/rss" },
    { id: "aje", name: "Al Jazeera", type: "rss", url: "https://www.aljazeera.com/xml/rss/all.xml", summaryOnly: true },
    { id: "npr", name: "NPR · العالم", type: "rss", url: "https://feeds.npr.org/1004/rss.xml" },

    // American academic articles (group "academic"): written or published by US scholars and universities, updated daily.
    { id: "conv", group: "academic", brand: "The Conversation — مقالات أساتذة الجامعات", name: "الأحدث", type: "rss", url: "https://theconversation.com/us/articles.atom" },
    { id: "conv-edu", group: "academic", brand: "The Conversation — مقالات أساتذة الجامعات", name: "تعليم", type: "rss", url: "https://theconversation.com/us/education/articles.atom" },
    { id: "conv-health", group: "academic", brand: "The Conversation — مقالات أساتذة الجامعات", name: "صحة", type: "rss", url: "https://theconversation.com/us/health/articles.atom" },
    { id: "conv-tech", group: "academic", brand: "The Conversation — مقالات أساتذة الجامعات", name: "علوم وتقنية", type: "rss", url: "https://theconversation.com/us/technology/articles.atom" },
    { id: "conv-env", group: "academic", brand: "The Conversation — مقالات أساتذة الجامعات", name: "بيئة", type: "rss", url: "https://theconversation.com/us/environment/articles.atom" },
    { id: "conv-biz", group: "academic", brand: "The Conversation — مقالات أساتذة الجامعات", name: "اقتصاد", type: "rss", url: "https://theconversation.com/us/business/articles.atom" },
    { id: "conv-pol", group: "academic", brand: "The Conversation — مقالات أساتذة الجامعات", name: "سياسة ومجتمع", type: "rss", url: "https://theconversation.com/us/politics/articles.atom" },
    { id: "conv-arts", group: "academic", brand: "The Conversation — مقالات أساتذة الجامعات", name: "ثقافة", type: "rss", url: "https://theconversation.com/us/arts/articles.atom" },
    { id: "sciam", group: "academic", brand: "جامعات ومؤسسات علمية أمريكية", name: "Scientific American", type: "rss", url: "http://rss.sciam.com/ScientificAmerican-Global" },
    { id: "harvard", group: "academic", brand: "جامعات ومؤسسات علمية أمريكية", name: "Harvard Gazette", type: "rss", url: "https://news.harvard.edu/gazette/feed/" },
    { id: "mit", group: "academic", brand: "جامعات ومؤسسات علمية أمريكية", name: "MIT News", type: "rss", url: "https://news.mit.edu/rss/feed" },
    { id: "smithsonian", group: "academic", brand: "جامعات ومؤسسات علمية أمريكية", name: "Smithsonian", type: "rss", url: "https://www.smithsonianmag.com/rss/latest_articles/" },
    { id: "nih", group: "academic", brand: "جامعات ومؤسسات علمية أمريكية", name: "NIH · الصحة الأمريكية", type: "rss", url: "https://www.nih.gov/news-releases/feed.xml" }
  ];
  SOURCES.forEach((x) => { if (!x.group) x.group = "news"; });
  const SOURCE_NAMES = { conv: "The Conversation", "conv-edu": "The Conversation", "conv-health": "The Conversation",
    "conv-tech": "The Conversation", "conv-env": "The Conversation", "conv-biz": "The Conversation",
    "conv-pol": "The Conversation", "conv-arts": "The Conversation" };
  const GROUP_HINT = {
    news: "أخبار حقيقية تتجدّد تلقائيًا من مواقع الأخبار العالمية، بلغتها الأصلية. الترجمة هنا آلية.",
    academic: "مقالات يكتبها أساتذة وباحثون في الجامعات الأمريكية، بلغة أكاديمية واضحة، وتتجدّد يوميًا. مناسبة لتعلّم مفردات أعلى مستوى. الترجمة هنا آلية."
  };
  const liveEl = $("#live");
  const feedCache = {};
  let liveGroup = "news";
  const groupSource = {
    news: store.get("liveSource", "g-world"),
    academic: store.get("liveSource_academic", "conv")
  };
  ["news", "academic"].forEach((g) => {
    if (!SOURCES.some((x) => x.id === groupSource[g] && x.group === g)) groupSource[g] = SOURCES.find((x) => x.group === g).id;
  });
  let liveSource = groupSource.news;
  let liveItems = [];
  let liveArticle = null;   // {item, sentences}
  let liveScroll = 0;

  async function loadGuardian(src) {
    const u = "https://content.guardianapis.com/search?section=" + src.section +
      "&show-fields=bodyText,trailText,thumbnail&page-size=25&order-by=newest&api-key=" + GUARDIAN_KEY;
    const r = await fetch(u);
    if (!r.ok) throw new Error("Guardian " + r.status);
    const j = await r.json();
    return (j.response.results || []).map((a) => ({
      title: a.webTitle,
      summary: stripHtml(a.fields && a.fields.trailText),
      body: (a.fields && a.fields.bodyText) || "",
      img: (a.fields && a.fields.thumbnail) || "",
      link: a.webUrl, date: a.webPublicationDate, source: "The Guardian", full: true
    }));
  }
  async function loadRSS(url, name) {
    try {
      const r = await fetch("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(url));
      const j = await r.json();
      if (j.status !== "ok" || !j.items || !j.items.length) throw new Error("rss2json");
      return j.items.map((it) => ({
        title: stripHtml(it.title), summary: stripHtml(it.description || it.content), body: "",
        img: it.thumbnail || (it.enclosure && it.enclosure.link) || "",
        link: it.link, date: it.pubDate, source: name, full: false
      }));
    } catch (e) {
      const r = await fetch("https://api.allorigins.win/raw?url=" + encodeURIComponent(url));
      if (!r.ok) throw new Error("allorigins " + r.status);
      const xml = new DOMParser().parseFromString(await r.text(), "text/xml");
      const items = Array.from(xml.getElementsByTagName("item"));
      if (!items.length) throw new Error("empty feed");
      return items.slice(0, 30).map((it) => {
        const g = (t) => (it.getElementsByTagName(t)[0] || {}).textContent || "";
        const m = it.getElementsByTagName("media:thumbnail")[0] || it.getElementsByTagName("media:content")[0];
        return { title: stripHtml(g("title")), summary: stripHtml(g("description")), body: "",
          img: m ? m.getAttribute("url") : "", link: g("link"), date: g("pubDate"), source: name, full: false };
      });
    }
  }
  // CNN's RSS feeds stopped updating, so the headlines come from CNN's text-only site (lite.cnn.com).
  async function loadCNN() {
    const r = await fetch("https://r.jina.ai/https://lite.cnn.com/");
    if (!r.ok) throw new Error("CNN " + r.status);
    const md = await r.text();
    const seen = new Set();
    const items = [];
    const re = /\[([^\]]{12,})\]\((https:\/\/lite\.cnn\.com\/(\d{4})\/(\d\d)\/(\d\d)\/[^)\s]+)\)/g;
    let m;
    while ((m = re.exec(md)) && items.length < 30) {
      if (seen.has(m[2])) continue;
      seen.add(m[2]);
      items.push({ title: m[1].trim(), summary: "", body: "", img: "", link: m[2],
        date: `${m[3]}-${m[4]}-${m[5]}T12:00:00Z`, dateOnly: true, source: "CNN", full: false });
    }
    if (!items.length) throw new Error("CNN empty");
    return items;
  }

  /* Full article text: the page is fetched through Jina Reader (free, no key) and the
     article itself is extracted with Mozilla Readability, the engine of Firefox's reader view. */
  let readabilityP = null;
  function loadReadability() {
    if (window.Readability) return Promise.resolve();
    if (!readabilityP) {
      readabilityP = new Promise((res, rej) => {
        const sc = document.createElement("script");
        sc.src = "https://cdn.jsdelivr.net/npm/@mozilla/readability@0.5.0/Readability.js";
        sc.onload = res;
        sc.onerror = () => { readabilityP = null; rej(new Error("readability")); };
        document.head.appendChild(sc);
      });
    }
    return readabilityP;
  }
  const fullCache = {};
  const JUNK = /hide caption|toggle caption|^updated:|^published:|^image (source|caption)|^getty images|^related:|^read more|^watch:|^listen|^sign up|^follow (us|bbc)|newsletter|contributed to this report|^copyright|^©/i;
  async function fetchFullText(url) {
    if (fullCache[url]) return fullCache[url];
    const [r] = await Promise.all([
      fetch("https://r.jina.ai/" + url, { headers: { "X-Return-Format": "html" } }),
      loadReadability()
    ]);
    if (!r.ok) throw new Error("reader " + r.status);
    const doc = new DOMParser().parseFromString(await r.text(), "text/html");
    const base = doc.createElement("base");
    base.href = url;
    doc.head.appendChild(base);
    const art = new window.Readability(doc).parse();
    if (!art) throw new Error("no article");
    const body = new DOMParser().parseFromString(art.content, "text/html");
    const paras = Array.from(body.querySelectorAll("p, li"))
      .filter((p) => !p.querySelector("p, li"))
      .map((p) => p.textContent.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").replace(/\s+/g, " ").trim())
      .filter((t) => t.length > 30 && !JUNK.test(t) && /[a-z]/.test(t))
      // photo captions and sub-headings usually have no final punctuation
      .filter((t) => /[.!?:"”’)]$/.test(t) || t.split(" ").length > 25);
    const text = paras.join(" ");
    if (text.split(" ").length < 60) throw new Error("too short");
    fullCache[url] = text;
    return text;
  }

  async function loadSource(src) {
    if (src.type === "cnn") return loadCNN();
    if (src.type === "guardian") {
      try { return await loadGuardian(src); }
      catch (e) { return loadRSS(src.rss, "The Guardian"); } // shared key busy: fall back to the RSS summaries
    }
    return loadRSS(src.url, SOURCE_NAMES[src.id] || src.name.split(" · ")[0]);
  }

  function renderSrcChips() {
    $("#liveHint").textContent = GROUP_HINT[liveGroup];
    const chip = (x) => `<button class="src-chip${x.id === liveSource ? " on" : ""}" data-src="${x.id}">${esc(x.name)}</button>`;
    const list = SOURCES.filter((x) => x.group === liveGroup);
    const brands = [];
    list.forEach((x) => { if (!brands.includes(x.brand)) brands.push(x.brand); });
    $("#srcChips").innerHTML = brands.map((b) =>
      (b ? `<div class="src-brand">${esc(b)}</div>` : "") + `<div class="src-row">${list.filter((x) => x.brand === b).map(chip).join("")}</div>`).join("");
  }
  async function showLive(id, force) {
    liveSource = id;
    groupSource[liveGroup] = id;
    store.set(liveGroup === "news" ? "liveSource" : "liveSource_academic", id);
    liveArticle = null;
    renderSrcChips();
    const src = SOURCES.find((s) => s.id === id);
    liveEl.innerHTML = '<div class="empty"><div class="spinner"></div>جارٍ تحميل الأخبار…</div>';
    try {
      const c = feedCache[id];
      let items;
      if (!force && c && Date.now() - c.t < 10 * 60 * 1000) items = c.items;
      else { items = await loadSource(src); feedCache[id] = { t: Date.now(), items }; }
      if (liveSource !== id) return;
      liveItems = items.filter((a) => a.title);
      renderLiveList();
    } catch (e) {
      if (liveSource !== id) return;
      liveEl.innerHTML = `<div class="empty">تعذّر تحميل أخبار هذا المصدر الآن.<br><br>
        <button class="btn primary" data-livereload="1">إعادة المحاولة</button><br><br>أو اختر مصدرًا آخر من الأعلى.</div>`;
    }
  }
  function renderLiveList() {
    liveEl.innerHTML = `<div class="live-bar"><span>${liveItems.length} خبرًا · اضغط على أي خبر لقراءته</span>
        <button class="btn" data-livereload="1">↻ تحديث</button></div>` +
      liveItems.map((a, i) => `
        <div class="live-item" data-live="${i}">
          ${a.img ? `<img src="${esc(a.img)}" alt="" loading="lazy" onerror="this.remove()">` : ""}
          <div class="txt">
            <div class="en">${esc(a.title)}</div>
            <div class="ar-line" data-tr="${esc(a.title)}"></div>
            ${a.summary ? `<div class="live-sum">${esc(a.summary.length > 160 ? a.summary.slice(0, 157) + "…" : a.summary)}</div>` : ""}
            <div class="live-meta">${esc(a.source)}${a.date ? " · " + esc(a.dateOnly ? formatDate(a.date.slice(0, 10)) : fmtTime(a.date)) : ""}</div>
          </div>
        </div>`).join("");
    observeTr(liveEl);
  }
  function sentenceHtml(s, si) {
    return `
          <div class="sentence" data-si="${si}">
            <div class="en-line">
              <button class="icon-btn" data-lsay="${si}" aria-label="استمع للجملة" title="استمع">🔊</button>
              <div class="en-text">${renderEnglish(s, false)}</div>
            </div>
            <div class="ar-line" data-tr="${esc(s)}"></div>
          </div>`;
  }
  const minutesAr = (n) => n === 1 ? "دقيقة" : n === 2 ? "دقيقتين" : n <= 10 ? `${n} دقائق` : `${n} دقيقة`;
  function renderLiveBody(sentences, note) {
    liveArticle.sentences = sentences;
    const box = $("#liveBody", liveEl);
    if (!box) return;
    const wc = sentences.join(" ").split(/\s+/).length;
    const rt = $("#readTime", liveEl);
    if (rt && !note && wc > 80) rt.textContent = `${wc.toLocaleString("en-US")} كلمة · قراءة نحو ${minutesAr(Math.max(1, Math.round(wc / 180)))}`;
    box.innerHTML = sentences.map(sentenceHtml).join("") + (note ? `<div class="live-note">${note}</div>` : "");
    observeTr(box);
  }
  function openLive(i, push) {
    stopAll();
    const a = liveItems[i];
    if (!a) return;
    liveScroll = window.scrollY;
    const src = SOURCES.find((x) => x.id === liveSource) || {};
    liveArticle = { item: a, sentences: [] };
    let host = "";
    try { host = new URL(a.link).hostname.replace(/^www\./, ""); } catch (e) {}
    const when = a.date ? (a.dateOnly ? formatDate(a.date.slice(0, 10)) : fmtTime(a.date)) : "";
    liveEl.innerHTML = `
      <button class="back" data-liveback="1">→ رجوع إلى قائمة الأخبار</button>
      <article class="article">
        ${a.img ? `<img class="art-img" src="${esc(a.img)}" alt="" onerror="this.remove()">` : ""}
        <div class="meta"><span class="tag">${esc(a.source)}${when ? " · " + esc(when) : ""}</span><span class="read-time" id="readTime"></span></div>
        <h2 class="title-en">${renderEnglish(a.title, false)}</h2>
        <p class="title-ar ar-line" data-tr="${esc(a.title)}"></p>
        <div class="article-actions" style="margin:0 0 6px">
          <button class="btn primary" data-liveread="1">▶ استمع للخبر كاملًا</button>
          <button class="btn" data-liveread="1" data-slow="1">🐢 ببطء</button>
          <button class="btn shadow-btn" data-shadow="live">🎙️ شادوينغ</button>
          <button class="btn" data-pdf="live">📄 PDF</button>
        </div>
        <div id="liveBody"></div>
        <div class="article-actions">
          <a class="source" href="${esc(a.link)}" target="_blank" rel="noopener">المصدر: ${esc(host)} ↗</a>
        </div>
      </article>`;
    window.scrollTo(0, 0);
    if (push !== false) history.pushState({ live: 1 }, "", location.hash || "#live");
    observeTr(liveEl);

    const summary = splitSentences(fixText(a.summary));
    const noteFail = "تعذّر جلب الخبر كاملًا الآن، فهذا ملخّصه. لقراءته كاملًا افتح موقعه الأصلي من الرابط بالأسفل.";
    if (a.full && a.body) { renderLiveBody(splitSentences(fixText(a.body))); return; }
    if (src.summaryOnly) {
      renderLiveBody(summary, "هذا الموقع لا يسمح بجلب نص الخبر كاملًا، فهذا ملخّصه. لقراءته كاملًا افتح موقعه الأصلي من الرابط بالأسفل.");
      return;
    }
    $("#liveBody", liveEl).innerHTML = '<div class="empty"><div class="spinner"></div>جارٍ تحميل الخبر كاملًا…</div>';
    const item = a;
    fetchFullText(a.link)
      .then((text) => {
        if (!liveArticle || liveArticle.item !== item) return;
        item.body = text;
        item.full = true;
        renderLiveBody(splitSentences(fixText(text)));
      })
      .catch(() => {
        if (!liveArticle || liveArticle.item !== item) return;
        if (summary.length) renderLiveBody(summary, noteFail);
        else $("#liveBody", liveEl).innerHTML = `<div class="live-note">تعذّر جلب الخبر الآن.
          <button class="retry" data-liveretry="${i}">إعادة المحاولة</button> أو افتح موقعه الأصلي من الرابط بالأسفل.</div>`;
      });
  }
  function closeLive() {
    stopShadowing();
    stopAll();
    liveArticle = null;
    renderLiveList();
    requestAnimationFrame(() => window.scrollTo(0, liveScroll));
  }
  function readLive(slow, btn) {
    if (!liveArticle || !liveArticle.sentences.length) return;
    const els = $$(".sentence", liveEl);
    speak(liveArticle.sentences, slow ? 0.7 : 0.95, btn, (i) => {
      els.forEach((e) => e.classList.remove("reading"));
      if (i >= 0 && els[i]) {
        els[i].classList.add("reading");
        els[i].scrollIntoView({ block: "center", behavior: "smooth" });
      }
    });
  }

  /* ---------- Word card ---------- */
  let cardSeq = 0;
  let cardInfo = null;   // the word currently shown, ready to be saved

  function exampleHtml(ex) {
    return `<div class="ex">
      <div class="en-line">
        <button class="icon-btn" data-speak="${esc(ex.en)}" aria-label="استمع">🔊</button>
        <div class="en-text">${esc(ex.en)}</div>
      </div>
      <div class="ar-line">${esc(ex.ar)}</div>
    </div>`;
  }
  function saveBtnHtml(key) {
    const on = isSaved(key);
    return `<button class="btn${on ? " saved" : ""}" data-save="1">${on ? "✓ في كلماتي" : "⭐ احفظ في كلماتي"}</button>`;
  }

  // fromLive: the word came from a live article, so the day's lesson vocabulary does not apply.
  function openCard(rawWord, forcedKey, ctx, fromLive) {
    const seq = ++cardSeq;
    let found = null;
    if (forcedKey) {
      (currentData ? currentData.articles : []).some((a) => {
        if (a.vocab && a.vocab[forcedKey]) { found = { key: forcedKey, entry: a.vocab[forcedKey] }; return true; }
        return false;
      });
    } else if (!fromLive) {
      found = wordMap[normalize(rawWord)] || null;
    }
    const display = found ? found.key : rawWord.replace(/[’']s$/i, "");
    const enc = encodeURIComponent(display);
    const links = `
      <div class="links">
        <a href="https://translate.google.com/?sl=en&tl=ar&text=${enc}" target="_blank" rel="noopener">ترجمة Google</a>
        <a href="https://dictionary.cambridge.org/dictionary/english-arabic/${encodeURIComponent(display.toLowerCase().replace(/\s+/g, "-"))}" target="_blank" rel="noopener">قاموس كامبريدج</a>
        <a href="https://youglish.com/pronounce/${enc}/english/us" target="_blank" rel="noopener">اسمعها في فيديوهات (YouGlish)</a>
      </div>`;
    const q = display.toLowerCase().trim();
    const dicts = `
      <div class="dicts">
        <a class="dict wr" href="https://www.wordreference.com/enar/${encodeURIComponent(q)}" target="_blank" rel="noopener">
          <b>WordReference</b><span>المعاني بالعربي</span></a>
        <a class="dict lg" href="https://www.ldoceonline.com/search/english/direct/?q=${encodeURIComponent(q)}" target="_blank" rel="noopener">
          <b>Longman</b><span>النطق الأمريكي 🔊</span></a>
      </div>`;
    const ctxHtml = ctx ? `<div class="ctx">${esc(ctx)}</div>` : "";

    if (found) {
      const e = found.entry;
      cardInfo = { key: savedKey(found.key), word: found.key, ar: e.ar, ipa: e.ipa || "", pron_ar: e.pron_ar || "", ctx: ctx || "" };
      cardBody.innerHTML = `
        <p class="card-word">${esc(found.key)}</p>
        <div class="card-ipa" dir="ltr">${esc(e.ipa || "")} <span class="pos">${esc(e.pos || "")}</span></div>
        ${e.pron_ar ? `<div class="card-pron">النطق التقريبي: ${esc(e.pron_ar)}</div>` : ""}
        <div class="meaning">${esc(e.ar)}</div>
        <div class="speak-row">
          <button class="btn primary" data-word="${esc(found.key)}">🔊 استمع</button>
          <button class="btn" data-speak="${esc(found.key)}" data-slow="1">🐢 ببطء</button>
          ${saveBtnHtml(found.key)}
        </div>
        ${dicts}
        ${ctxHtml}
        ${e.examples && e.examples.length ? `<div class="examples"><h4>أمثلة</h4>${e.examples.map(exampleHtml).join("")}</div>` : ""}
        ${links}`;
    } else {
      cardInfo = { key: savedKey(display), word: display, ar: "", ipa: "", pron_ar: "", ctx: ctx || "" };
      cardBody.innerHTML = `
        <p class="card-word">${esc(display)}</p>
        <div class="card-ipa" dir="ltr" id="cIpa"></div>
        <div class="meaning" id="cMeaning">…</div>
        <div class="speak-row">
          <button class="btn primary" data-word="${esc(display)}">🔊 استمع</button>
          <button class="btn" data-speak="${esc(display)}" data-slow="1">🐢 ببطء</button>
          ${saveBtnHtml(display)}
        </div>
        ${dicts}
        ${ctxHtml}
        <div class="defs" id="cDefs"></div>
        ${links}`;
      translate(normalize(display))
        .then((t) => {
          if (seq !== cardSeq) return;
          cardInfo.ar = t;
          $("#cMeaning").textContent = t || "—";
        })
        .catch(() => { if (seq === cardSeq) $("#cMeaning").textContent = "تعذّرت الترجمة، جرّب الروابط بالأسفل"; });
      getDict(display).then((data) => {
        if (seq !== cardSeq || !data) return;
        cardInfo.ipa = dictIpa(data);
        $("#cIpa").textContent = cardInfo.ipa;
        $("#cDefs").innerHTML = (data[0].meanings || []).slice(0, 2).map((m) =>
          `<div class="pos">${esc(m.partOfSpeech)}</div>` +
          (m.definitions || []).slice(0, 2).map((d) => `<p>• ${esc(d.definition)}</p>`).join("")).join("");
      });
    }
    overlay.hidden = false;
    card.hidden = false;
    const mainBtn = cardBody.querySelector("[data-word]");
    sayWord(display, mainBtn).then((human) => {
      if (human && !card.hidden && seq === cardSeq) {
        const tag = document.createElement("div");
        tag.className = "rec-tag";
        tag.textContent = "🎙️ نطق بصوت بشري حقيقي";
        mainBtn.parentNode.after(tag);
      }
    });
  }

  function toggleSave(btn) {
    const c = cardInfo;
    if (!c) return;
    if (isSaved(c.key)) {
      myWords = myWords.filter((x) => x.key !== c.key);
      toast("حُذفت من كلماتي");
    } else {
      myWords.unshift({ key: c.key, word: c.word, ar: c.ar, ipa: c.ipa, pron_ar: c.pron_ar, ctx: c.ctx, t: Date.now(), score: 0 });
      toast("تم الحفظ في كلماتي ⭐");
    }
    saveWords();
    const on = isSaved(c.key);
    btn.classList.toggle("saved", on);
    btn.textContent = on ? "✓ في كلماتي" : "⭐ احفظ في كلماتي";
    markSaved();
  }

  function closeCard() {
    cardSeq++;
    stopAll();
    card.hidden = true;
    overlay.hidden = true;
    if (activeWordEl) activeWordEl.classList.remove("active");
    activeWordEl = null;
  }

  /* ---------- My words & review ---------- */
  const vocabEl = $("#vocab");
  function renderVocab() {
    if (!myWords.length) {
      vocabEl.innerHTML = `<div class="empty">لم تحفظ أي كلمة بعد.<br>اضغط على أي كلمة في الأخبار، ثم اختر «⭐ احفظ في كلماتي».</div>`;
      return;
    }
    vocabEl.innerHTML = `
      <div class="v-head"><h2>كلماتي (${myWords.length})</h2>
        <div class="v-actions">
          <button class="btn primary" data-review="1">🃏 راجع كلماتي</button>
          <button class="btn" data-pdfwords="1">📄 PDF</button>
          <button class="btn" data-export="1">⬇ تصدير إلى Excel</button>
        </div></div>` +
      myWords.map((v, i) => `
        <div class="vitem">
          <button class="icon-btn" data-vsay="${i}" aria-label="استمع">🔊</button>
          <div class="body">
            <div class="v-word">${esc(v.word)}${v.ipa ? `<span class="ipa">${esc(v.ipa)}</span>` : ""}</div>
            <div class="v-ar">${esc(v.ar || "")}${v.pron_ar ? ` <span class="card-pron">(${esc(v.pron_ar)})</span>` : ""}</div>
            ${v.ctx ? `<div class="ctx">${esc(v.ctx)}</div>` : ""}
          </div>
          <button class="del" data-vdel="${i}" aria-label="حذف" title="حذف">🗑</button>
        </div>`).join("");
  }
  function exportCSV() {
    const q = (s) => '"' + String(s || "").replace(/"/g, '""') + '"';
    const csv = "\ufeffword,arabic,ipa,pronunciation,sentence\n" +
      myWords.map((v) => [v.word, v.ar, v.ipa, v.pron_ar, v.ctx].map(q).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "my-words.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  let deck = [], di = 0, known = 0;
  function startReview() {
    // Words you missed most (lowest score) come first; at most 20 per round.
    deck = myWords.slice().sort((a, b) => (a.score || 0) - (b.score || 0) || a.t - b.t).slice(0, 20);
    di = 0; known = 0;
    renderFlash();
  }
  function renderFlash() {
    if (di >= deck.length) {
      vocabEl.innerHTML = `<div class="flash"><div style="font-size:2.5rem">🎉</div>
        <p class="meaning">انتهت المراجعة! عرفت ${known} من ${deck.length}</p>
        <div class="flash-actions"><button class="btn primary" data-review="1">راجع مرة أخرى</button>
        <button class="btn" data-vlist="1">قائمة كلماتي</button></div></div>`;
      return;
    }
    const v = deck[di];
    vocabEl.innerHTML = `
      <p class="progress">${di + 1} / ${deck.length}</p>
      <div class="flash">
        <p class="card-word">${esc(v.word)}</p>
        <div class="card-ipa" dir="ltr">${esc(v.ipa || "")}</div>
        <div class="flash-actions">
          <button class="btn" data-fsay="1">🔊 استمع</button>
          <button class="btn primary" data-fshow="1">أظهر المعنى</button>
        </div>
        <div id="flashBack" hidden>
          <div class="meaning">${esc(v.ar || "")}</div>
          ${v.pron_ar ? `<div class="card-pron">النطق التقريبي: ${esc(v.pron_ar)}</div>` : ""}
          ${v.ctx ? `<div class="ctx">${esc(v.ctx)}</div>` : ""}
          <div class="flash-actions">
            <button class="btn primary" data-grade="1">✓ عرفتها</button>
            <button class="btn" data-grade="0">✗ لم أعرفها</button>
          </div>
        </div>
      </div>
      <p style="text-align:center"><button class="btn" data-vlist="1">إنهاء المراجعة</button></p>`;
    sayWord(v.word, $("[data-fsay]", vocabEl));
  }
  function grade(ok) {
    const v = deck[di];
    const item = myWords.find((x) => x.key === v.key);
    if (item) item.score = Math.max(0, (item.score || 0) + (ok ? 1 : -1));
    if (ok) known++;
    saveWords();
    di++;
    renderFlash();
  }

  /* ---------- Shadowing: listen → repeat → (hear yourself, see your score) ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const shSet = Object.assign({ repeat: 1, pause: 1.5, slow: false, record: true, blind: false }, store.get("shadowSettings", {}));
  const saveShSet = () => store.set("shadowSettings", shSet);
  let sh = null;         // {sentences, els, i, token, paused, stream}
  let srBroken = false;  // speech recognition not available here (blocked or offline)
  const shBar = $("#shadowBar");

  // Speak and resolve with the time it took (ms), so the pause can match the sentence length.
  function speakP(text, rate) {
    return new Promise((res) => {
      const t0 = performance.now();
      let done = false;
      speak(text, rate, null, (i) => { if (i === -1 && !done) { done = true; res(performance.now() - t0); } });
    });
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const alive = (tok) => sh && sh.token === tok && !sh.paused;

  function startRecorder() {
    if (!shSet.record || !sh.stream || !window.MediaRecorder) return null;
    const chunks = [];
    let rec;
    try { rec = new MediaRecorder(sh.stream); } catch (e) { return null; }
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.start();
    return {
      stop: () => new Promise((res) => {
        rec.onstop = () => res(chunks.length ? new Blob(chunks, { type: rec.mimeType || "audio/webm" }) : null);
        try { rec.stop(); } catch (e) { res(null); }
      })
    };
  }
  function startRecognition() {
    if (!SR || srBroken) return null;
    const r = new SR();
    r.lang = "en-US";
    r.continuous = true;
    r.interimResults = false;
    let text = "";
    let ended = false;
    let endRes = null;
    r.onresult = (e) => {
      text = Array.from(e.results).map((x) => x[0].transcript).join(" ");
    };
    r.onerror = (e) => { if (/not-allowed|service-not-allowed|network|audio-capture/.test(e.error)) srBroken = true; };
    r.onend = () => { ended = true; if (endRes) endRes(text); };
    try { r.start(); } catch (e) { return null; }
    return {
      stop: () => new Promise((res) => {
        if (ended) return res(text);
        endRes = res;
        try { r.stop(); } catch (e) { res(text); }
        setTimeout(() => res(text), 2500);
      })
    };
  }
  function playBlob(blob, tok) {
    return new Promise((res) => {
      const a = new Audio(URL.createObjectURL(blob));
      currentAudio = a;
      a.onended = a.onerror = () => { URL.revokeObjectURL(a.src); res(); };
      const iv = setInterval(() => { if (!alive(tok)) { clearInterval(iv); a.pause(); res(); } }, 200);
      a.addEventListener("ended", () => clearInterval(iv));
      a.play().catch(() => res());
    });
  }

  // Word-by-word comparison (longest common subsequence) of what was said with the sentence.
  const words = (s) => String(s).toLowerCase().replace(/[’']/g, "'").match(/[a-z0-9']+/g) || [];
  function scoreHtml(sentence, heard) {
    const target = String(sentence).split(/\s+/).filter(Boolean);
    const tw = target.map((w) => (words(w)[0] || ""));
    const hw = words(heard);
    const n = tw.length, m = hw.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
      dp[i][j] = tw[i] && tw[i] === hw[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const ok = new Array(n).fill(false);
    for (let i = 0, j = 0; i < n && j < m;) {
      if (tw[i] && tw[i] === hw[j]) { ok[i] = true; i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
    }
    const counted = tw.filter(Boolean).length || 1;
    const pct = Math.round(100 * ok.filter((x, i) => x && tw[i]).length / counted);
    const face = pct >= 85 ? "🌟 ممتاز" : pct >= 60 ? "👍 جيد" : "💪 حاول مرة أخرى";
    return `<div class="sh-score"><b>${face}: ${pct}%</b>
      <div class="sh-words" dir="ltr">${target.map((w, i) => `<span class="${!tw[i] || ok[i] ? "ok" : "miss"}">${esc(w)}</span>`).join(" ")}</div>
      <div class="sh-heard" dir="ltr">سمعتك تقول: “${esc(heard || "…")}”</div></div>`;
  }

  function shStatus(kind, ms) {
    const st = $("#shStatus");
    if (kind === "listen") st.innerHTML = '<span class="sh-pill listen">🔊 استمع…</span>';
    else if (kind === "turn") {
      st.innerHTML = `<span class="sh-pill turn">🗣️ دورك! كرّر الجملة الآن${shSet.record ? " 🔴" : ""}</span><div class="sh-progress"><i style="animation-duration:${ms}ms"></i></div>`;
    } else if (kind === "play") st.innerHTML = '<span class="sh-pill play">🎧 هذا صوتك</span>';
    else if (kind === "paused") st.innerHTML = '<span class="sh-pill">⏸ متوقف مؤقتًا</span>';
    else if (kind === "done") st.innerHTML = '<span class="sh-pill done">🎉 أحسنت! انتهى الخبر</span>';
  }
  function shRenderSentence() {
    const i = sh.i;
    $("#shCount").textContent = `الجملة ${Math.min(i + 1, sh.sentences.length)} من ${sh.sentences.length}`;
    $("#shText").textContent = sh.sentences[i] || "";
    $("#shText").classList.toggle("blind", shSet.blind);
    $("#shResult").innerHTML = "";
    sh.els.forEach((e, k) => e && e.classList.toggle("shadowing", k === i));
    if (sh.els[i]) sh.els[i].scrollIntoView({ block: "center", behavior: "smooth" });
    $("#shPlay").textContent = sh.paused ? "▶" : "⏸";
  }

  async function shLoop(tok) {
    while (alive(tok) && sh.i < sh.sentences.length) {
      shRenderSentence();
      const sentence = sh.sentences[sh.i];
      for (let r = 0; r < shSet.repeat; r++) {
        if (!alive(tok)) return;
        shStatus("listen");
        const dur = await speakP(sentence, shSet.slow ? 0.7 : 0.95);
        if (!alive(tok)) return;
        const pauseMs = Math.round(Math.max(1500, dur * shSet.pause) + 400);
        const rec = startRecorder();
        const recog = startRecognition();
        shStatus("turn", pauseMs);
        await sleep(pauseMs);
        const blob = rec ? await rec.stop() : null;
        const heard = recog ? await recog.stop() : null;
        if (!alive(tok)) return;
        if (heard !== null && !srBroken) {
          $("#shResult").innerHTML = heard.trim() ? scoreHtml(sentence, heard)
            : '<div class="sh-score">🤔 لم أسمع صوتك. تكلّم بصوت أوضح، وتأكد أن الميكروفون يعمل.</div>';
        }
        if (blob) { shStatus("play"); await playBlob(blob, tok); if (!alive(tok)) return; await sleep(300); }
      }
      if (!alive(tok)) return;
      sh.i++;
    }
    if (alive(tok)) {
      sh.els.forEach((e) => e && e.classList.remove("shadowing"));
      shStatus("done");
      $("#shPlay").textContent = "↺";
      sh.finished = true;
    }
  }
  function shRestart() {
    if (!sh) return;
    sh.token++;
    sh.paused = false;
    sh.finished = false;
    stopAll();
    shLoop(sh.token);
  }

  async function startShadowing(sentences, els) {
    stopShadowing();
    if (!sentences.length) return;
    sh = { sentences, els, i: 0, token: 0, paused: false, stream: null };
    shBar.hidden = false;
    document.body.classList.add("shadow-on");
    $("#shRepeat").value = String(shSet.repeat);
    $("#shPause").value = String(shSet.pause);
    $("#shSlow").checked = shSet.slow;
    $("#shRecord").checked = shSet.record;
    $("#shBlind").checked = shSet.blind;
    $("#shResult").innerHTML = "";
    if (shSet.record) await getMic();
    if (sh) shRestart();
  }
  async function getMic() {
    if (!sh || sh.stream) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { shSet.record = false; $("#shRecord").checked = false; return; }
    try {
      sh.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      shSet.record = false;
      $("#shRecord").checked = false;
      toast("لم يُسمح بالميكروفون، فسيعمل الشادوينغ بدون تسجيل");
    }
  }
  function stopShadowing() {
    if (!sh) return;
    sh.token++;
    stopAll();
    if (sh.stream) sh.stream.getTracks().forEach((t) => t.stop());
    sh.els.forEach((e) => e && e.classList.remove("shadowing"));
    sh = null;
    shBar.hidden = true;
    document.body.classList.remove("shadow-on");
  }
  function shGo(i) {
    if (!sh) return;
    sh.i = Math.max(0, Math.min(sh.sentences.length - 1, i));
    shRestart();
  }

  shBar.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b || !sh) return;
    if (b.id === "shClose") stopShadowing();
    else if (b.id === "shPrev") shGo(sh.i - 1);
    else if (b.id === "shNext") shGo(sh.i + 1);
    else if (b.id === "shAgain") shGo(sh.i);
    else if (b.id === "shPlay") {
      if (sh.finished) { shGo(0); return; }
      if (sh.paused) shRestart();
      else { sh.paused = true; sh.token++; stopAll(); shStatus("paused"); $("#shPlay").textContent = "▶"; }
    }
  });
  shBar.addEventListener("change", async (ev) => {
    const t = ev.target;
    if (t.id === "shRepeat") shSet.repeat = Number(t.value);
    if (t.id === "shPause") shSet.pause = Number(t.value);
    if (t.id === "shSlow") shSet.slow = t.checked;
    if (t.id === "shBlind") { shSet.blind = t.checked; $("#shText").classList.toggle("blind", shSet.blind); }
    if (t.id === "shRecord") { shSet.record = t.checked; if (t.checked) await getMic(); }
    saveShSet();
  });

  /* ---------- PDF: a clean printable page; the browser's "Save as PDF" keeps Arabic and English text intact ---------- */
  let printCleanup = null;
  function printHtml(html, title) {
    if (printCleanup) printCleanup();
    const area = $("#printArea");
    area.innerHTML = html;
    const oldTitle = document.title;
    document.title = title; // becomes the PDF's file name
    document.body.classList.add("printing");
    // The print-only layout affects nothing on screen, so it can stay until printing is over.
    const done = () => {
      document.body.classList.remove("printing");
      area.innerHTML = "";
      document.title = oldTitle;
      window.removeEventListener("afterprint", done);
      printCleanup = null;
    };
    printCleanup = done;
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 300); // let fonts settle before the print dialog opens
  }
  const fileName = (s) => String(s).replace(/[^\p{L}\p{N} _.-]/gu, "").trim().slice(0, 80) || "article";
  const withAr = () => toggleAr.checked;
  function pdfHead(kind, source, when, link) {
    return `<div class="p-brand">World News English · أخبار العالم بالإنجليزية</div>
      <div class="p-meta">${esc(kind)}${source ? " · " + esc(source) : ""}${when ? " · " + esc(when) : ""}</div>
      ${link ? `<div class="p-link" dir="ltr">${esc(link)}</div>` : ""}`;
  }
  function pdfSentences(pairs) {
    return `<ol class="p-sents">${pairs.map((p) => `<li><div class="p-en" dir="ltr">${esc(p.en)}</div>${withAr() && p.ar ? `<div class="p-ar">${esc(p.ar)}</div>` : ""}</li>`).join("")}</ol>`;
  }

  function pdfLesson(ai) {
    const a = currentData.articles[ai];
    const vocab = Object.entries(a.vocab || {});
    const html = `${pdfHead("درس اليوم", a.category_ar, formatDate(currentData.date || dateSelect.value), a.source)}
      <h1 class="p-title" dir="ltr">${esc(a.title)}</h1>
      ${withAr() ? `<h2 class="p-title-ar">${esc(a.title_ar)}</h2>` : ""}
      ${pdfSentences(a.sentences)}
      ${vocab.length ? `<h3 class="p-h">كلمات الدرس</h3>
        <table class="p-table"><thead><tr><th>الكلمة</th><th>النطق</th><th>المعنى</th><th>مثال</th></tr></thead><tbody>
        ${vocab.map(([k, e]) => `<tr><td dir="ltr"><b>${esc(k)}</b><br><small>${esc(e.pos || "")}</small></td>
          <td><span dir="ltr">${esc(e.ipa || "")}</span><br>${esc(e.pron_ar || "")}</td><td>${esc(e.ar)}</td>
          <td>${(e.examples || []).slice(0, 1).map((x) => `<div dir="ltr">${esc(x.en)}</div><div>${esc(x.ar)}</div>`).join("")}</td></tr>`).join("")}
        </tbody></table>` : ""}`;
    printHtml(html, fileName(a.title));
  }

  async function pdfLive(btn) {
    if (!liveArticle || !liveArticle.sentences.length) { toast("انتظر حتى يكتمل تحميل الخبر"); return; }
    const a = liveArticle.item;
    const sents = liveArticle.sentences.slice();
    let titleAr = "";
    let ars = [];
    if (withAr()) {
      btn.disabled = true;
      const label = btn.textContent;
      let n = 0;
      const tick = () => { btn.textContent = `⏳ تجهيز الترجمة ${Math.round(100 * n / (sents.length + 1))}%`; };
      tick();
      const tr = (s) => enqueue(() => translate(s)).catch(() => "").then((x) => { n++; tick(); return x; });
      [titleAr, ...ars] = await Promise.all([tr(a.title), ...sents.map(tr)]);
      btn.textContent = label;
      btn.disabled = false;
    }
    const when = a.date ? (a.dateOnly ? formatDate(a.date.slice(0, 10)) : fmtTime(a.date)) : "";
    const kind = liveGroup === "academic" ? "مقال أكاديمي" : "خبر";
    const html = `${pdfHead(kind, a.source, when, a.link)}
      <h1 class="p-title" dir="ltr">${esc(a.title)}</h1>
      ${titleAr ? `<h2 class="p-title-ar">${esc(titleAr)}</h2>` : ""}
      ${pdfSentences(sents.map((en, i) => ({ en, ar: ars[i] })))}
      <p class="p-note">${withAr() ? "الترجمة العربية آلية. " : ""}النص من مصدره الأصلي، للاستخدام الشخصي في تعلّم اللغة.</p>`;
    printHtml(html, fileName(a.title));
  }

  function pdfWords() {
    if (!myWords.length) return;
    const html = `${pdfHead("كلماتي", `${myWords.length} كلمة`, formatDate(new Date().toISOString().slice(0, 10)), "")}
      <h1 class="p-title-ar">كلماتي المحفوظة</h1>
      <table class="p-table"><thead><tr><th>#</th><th>الكلمة</th><th>النطق</th><th>المعنى</th><th>الجملة التي وردت فيها</th></tr></thead><tbody>
      ${myWords.map((v, i) => `<tr><td>${i + 1}</td><td dir="ltr"><b>${esc(v.word)}</b></td>
        <td><span dir="ltr">${esc(v.ipa || "")}</span>${v.pron_ar ? `<br>${esc(v.pron_ar)}` : ""}</td>
        <td>${esc(v.ar || "")}</td><td dir="ltr" class="p-ctx">${esc(v.ctx || "")}</td></tr>`).join("")}
      </tbody></table>`;
    printHtml(html, "my-words");
  }

  /* ---------- Tabs ---------- */
  let currentTab = "lessons";
  function showTab(tab) {
    stopShadowing();
    stopAll();
    closeCard();
    currentTab = tab;
    const view = tab === "academic" ? "live" : tab;
    ["lessons", "live", "vocab"].forEach((t) => { $("#view-" + t).hidden = t !== view; });
    $$(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
    document.body.classList.toggle("not-lessons", tab !== "lessons");
    if (view === "live") {
      const group = tab === "academic" ? "academic" : "news";
      if (group !== liveGroup || !liveItems.length) {
        liveGroup = group;
        liveItems = [];
        liveArticle = null;
        showLive(groupSource[group]);
      } else if (liveArticle) closeLive();
    }
    if (tab === "vocab") renderVocab();
    if (tab === "lessons") markSaved();
    store.set("tab", tab);
    window.scrollTo(0, 0);
  }

  /* ---------- Events ---------- */
  function contextOf(w) {
    const s = w.closest(".sentence");
    if (s) return $(".en-text", s).textContent.trim();
    const t = w.closest(".title-en");
    return t ? t.textContent.trim() : "";
  }

  document.addEventListener("click", (ev) => {
    const t = ev.target;
    const tab = t.closest("[data-tab]");
    if (tab) { showTab(tab.dataset.tab); return; }

    const w = t.closest(".w");
    if (w) {
      if (activeWordEl) activeWordEl.classList.remove("active");
      activeWordEl = w;
      w.classList.add("active");
      openCard(w.dataset.w, null, contextOf(w), !!w.closest("#view-live"));
      return;
    }
    const chip = t.closest(".chip");
    if (chip) { openCard(chip.dataset.key, chip.dataset.key); return; }

    const sv = t.closest("[data-save]");
    if (sv) { toggleSave(sv); return; }

    const say = t.closest("[data-say]");
    if (say) {
      const [ai, si] = say.dataset.say.split(":").map(Number);
      speak(currentData.articles[ai].sentences[si].en, 0.95, say);
      return;
    }
    const wb = t.closest("[data-word]");
    if (wb) { sayWord(wb.dataset.word, wb); return; }
    if (t.closest("[data-closetip]")) { store.set("maleTipShown", true); showNote(""); return; }
    const sp = t.closest("[data-speak]");
    if (sp) { speak(sp.dataset.speak, sp.dataset.slow ? 0.6 : 0.95, sp.classList.contains("icon-btn") ? sp : null); return; }

    const all = t.closest("[data-readall]");
    if (all) {
      const a = currentData.articles[Number(all.dataset.readall)];
      const text = [a.title + "."].concat(a.sentences.map((s) => s.en));
      speak(text, all.dataset.slow ? 0.7 : 0.95, all);
      return;
    }

    const pdfb = t.closest("[data-pdf]");
    if (pdfb) {
      stopShadowing();
      if (pdfb.dataset.pdf === "live") pdfLive(pdfb); else pdfLesson(Number(pdfb.dataset.pdf));
      return;
    }
    if (t.closest("[data-pdfwords]")) { pdfWords(); return; }
    const shb = t.closest("[data-shadow]");
    if (shb) {
      if (shb.dataset.shadow === "live") {
        if (!liveArticle || !liveArticle.sentences.length) { toast("انتظر حتى يكتمل تحميل الخبر"); return; }
        startShadowing(liveArticle.sentences.slice(), $$("#liveBody .sentence", liveEl));
      } else {
        const ai = Number(shb.dataset.shadow);
        const art = shb.closest(".article");
        startShadowing(currentData.articles[ai].sentences.map((x) => x.en), $$(".sentence", art));
      }
      return;
    }

    // live news
    const src = t.closest("[data-src]");
    if (src) { showLive(src.dataset.src); return; }
    if (t.closest("[data-livereload]")) { showLive(liveSource, true); return; }
    const li = t.closest("[data-live]");
    if (li) { openLive(Number(li.dataset.live)); return; }
    if (t.closest("[data-liveback]")) { history.back(); return; }
    const lrt = t.closest("[data-liveretry]");
    if (lrt) { openLive(Number(lrt.dataset.liveretry), false); return; }
    const lr = t.closest("[data-liveread]");
    if (lr) { readLive(!!lr.dataset.slow, lr); return; }
    const ls = t.closest("[data-lsay]");
    if (ls) {
      const si = Number(ls.dataset.lsay);
      const el = ls.closest(".sentence");
      speak(liveArticle.sentences[si], 0.95, ls, (i) => el.classList.toggle("reading", i >= 0));
      return;
    }

    // my words
    if (t.closest("[data-review]")) { startReview(); return; }
    if (t.closest("[data-export]")) { exportCSV(); return; }
    if (t.closest("[data-vlist]")) { stopAll(); renderVocab(); return; }
    const vs = t.closest("[data-vsay]");
    if (vs) { sayWord(myWords[Number(vs.dataset.vsay)].word, vs); return; }
    const vd = t.closest("[data-vdel]");
    if (vd) { myWords.splice(Number(vd.dataset.vdel), 1); saveWords(); renderVocab(); return; }
    if (t.closest("[data-fsay]")) { sayWord(deck[di].word, t.closest("[data-fsay]")); return; }
    if (t.closest("[data-fshow]")) { $("#flashBack").hidden = false; t.closest("[data-fshow]").hidden = true; return; }
    const g = t.closest("[data-grade]");
    if (g) { grade(g.dataset.grade === "1"); return; }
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
  window.addEventListener("popstate", () => {
    if ((currentTab === "live" || currentTab === "academic") && liveArticle) closeLive();
  });

  function applyArToggle() {
    document.body.classList.toggle("no-ar", !toggleAr.checked);
    try { localStorage.setItem("showAr", toggleAr.checked ? "1" : "0"); } catch (e) {}
  }
  try { if (localStorage.getItem("showAr") === "0") toggleAr.checked = false; } catch (e) {}
  toggleAr.addEventListener("change", applyArToggle);
  applyArToggle();

  /* ---------- Data loading: daily lessons ---------- */
  const embedded = window.__NEWS__ || null; // used by a single-file preview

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
    stopShadowing();
    articlesEl.innerHTML = '<p class="empty">جارٍ التحميل…</p>';
    try {
      renderDay(await getDay(date));
      history.replaceState(null, "", "#" + date);
    } catch (e) {
      articlesEl.innerHTML = '<p class="empty">تعذّر تحميل أخبار هذا اليوم.</p>';
    }
  }

  /* ---------- Install as a desktop/phone app ---------- */
  let installEvt = null;
  const installBtn = $("#installBtn");
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvt = e;
    installBtn.hidden = false;
  });
  installBtn.addEventListener("click", async () => {
    if (!installEvt) return;
    installEvt.prompt();
    const choice = await installEvt.userChoice;
    if (choice.outcome === "accepted") toast("تم التثبيت ✓ ستجد الأيقونة على سطح المكتب وفي قائمة البرامج");
    installEvt = null;
    installBtn.hidden = true;
  });
  window.addEventListener("appinstalled", () => { installBtn.hidden = true; });

  saveWords();
  (async function init() {
    const startTab = location.hash === "#live" ? "live" : location.hash === "#academic" ? "academic" : store.get("tab", "lessons");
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
    if (startTab !== "lessons") showTab(startTab);
  })();
})();
