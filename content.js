// CW4ZY GFORM — content.js v5
// by alchemist4real
// Built from real DOM scan. No assumptions, no tables, pure radiogroup matching.

(() => {
  if (window.__CW4ZY_REGISTERED__) return;
  window.__CW4ZY_REGISTERED__ = true;

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ── Fire click sequence ─────────────────────────
  function fireClick(el) {
    if (!el) return false;
    ['mouseover', 'mousedown', 'click', 'mouseup'].forEach(ev =>
      el.dispatchEvent(new MouseEvent(ev, { bubbles: true, cancelable: true }))
    );
    return true;
  }

  // ── Type into textarea/input (React-safe) ───────
  function typeInto(el, text) {
    if (!el || el.value.trim() !== '') return; // skip if already filled
    el.focus();
    const proto = el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, text); else el.value = text;
    ['input', 'change', 'blur'].forEach(ev =>
      el.dispatchEvent(new Event(ev, { bubbles: true }))
    );
  }

  // ── Classify a radiogroup by its options ────────
  // Returns: 'RATING' | 'YA_TIDAK' | 'TIDAK_ADA' | 'UNKNOWN'
  function classifyByOptions(radios) {
    const vals = radios.map(r => r.getAttribute('data-value') || '');

    // Pure numeric options → RATING (e.g. "1","2","3","4")
    const numeric = vals.filter(v => /^\d+$/.test(v));
    if (numeric.length >= 2 && numeric.length === vals.filter(v => v !== '__other_option__' && v !== '').length) {
      return 'RATING';
    }

    // Has "Ya" and "Tidak" → YA_TIDAK
    if (vals.includes('Ya') && vals.includes('Tidak')) return 'YA_TIDAK';

    // Has "Tidak ada" → TIDAK_ADA (sarana/prasarana complaint)
    if (vals.includes('Tidak ada')) return 'TIDAK_ADA';

    return 'UNKNOWN';
  }

  // ── Get numeric values from radios ─────────────
  function getNumericRadios(radios) {
    return radios
      .filter(r => /^\d+$/.test(r.getAttribute('data-value') || ''))
      .sort((a, b) => parseInt(a.getAttribute('data-value')) - parseInt(b.getAttribute('data-value')));
  }

  // ── Pick rating radio by target value ───────────
  // Scans available numeric vals, picks closest to target without exceeding max
  function pickRatingRadio(radios, targetVal) {
    const numeric = getNumericRadios(radios);
    if (!numeric.length) return null;

    const vals = numeric.map(r => parseInt(r.getAttribute('data-value')));
    const min = vals[0];
    const max = vals[vals.length - 1];

    // Clamp target to available range
    const clamped = Math.min(Math.max(targetVal, min), max);

    // Find exact match first
    let pick = numeric.find(r => parseInt(r.getAttribute('data-value')) === clamped);

    // If no exact match, find nearest
    if (!pick) {
      let nearest = numeric[0];
      let minDiff = Math.abs(parseInt(nearest.getAttribute('data-value')) - clamped);
      for (const r of numeric) {
        const diff = Math.abs(parseInt(r.getAttribute('data-value')) - clamped);
        if (diff < minDiff) { minDiff = diff; nearest = r; }
      }
      pick = nearest;
    }

    return { el: pick, min, max, picked: parseInt(pick.getAttribute('data-value')) };
  }

  // ── Main fill: all radiogroups on page ──────────
  function fillAllRadiogroups(targetRating, emit) {
    let ratingFilled = 0, yaTidakFilled = 0, tidakAdaFilled = 0, skipped = 0;

    document.querySelectorAll('[role="radiogroup"]').forEach(grp => {
      const radios = [...grp.querySelectorAll('[role="radio"]')];
      if (!radios.length) return;

      // Skip already answered
      if (radios.some(r => r.getAttribute('aria-checked') === 'true')) return;

      const type = classifyByOptions(radios);

      if (type === 'RATING') {
        const result = pickRatingRadio(radios, targetRating);
        if (result && fireClick(result.el)) {
          ratingFilled++;
          // Warn if clamped (form max lower than target)
          if (result.picked !== targetRating) {
            emit(`rating clamped: target ${targetRating} → picked ${result.picked} (max=${result.max})`, 'warn');
          }
        }

      } else if (type === 'YA_TIDAK') {
        // Always pick "Tidak" — dosen tidak digantikan
        const tidak = radios.find(r => r.getAttribute('data-value') === 'Tidak');
        if (fireClick(tidak)) yaTidakFilled++;

      } else if (type === 'TIDAK_ADA') {
        // Sarana/prasarana complaint → Tidak ada
        const tidakAda = radios.find(r => r.getAttribute('data-value') === 'Tidak ada');
        if (fireClick(tidakAda)) tidakAdaFilled++;

      } else {
        // UNKNOWN — log and skip
        const sample = radios.map(r => r.getAttribute('data-value')).join('/');
        emit(`skip unknown radiogroup: vals=[${sample}]`, 'warn');
        skipped++;
      }
    });

    if (ratingFilled)   emit(`rating: ${ratingFilled} soal → nilai ${targetRating}`, 'ok');
    if (yaTidakFilled)  emit(`ya/tidak: ${yaTidakFilled} → "Tidak"`, 'ok');
    if (tidakAdaFilled) emit(`sarana: ${tidakAdaFilled} → "Tidak ada"`, 'ok');
    if (skipped)        emit(`${skipped} radiogroup tidak dikenali`, 'warn');
  }

  // ── Fill text fields ────────────────────────────
  // From scan: ALL text fields are "not required", label = dosen pengganti/saran
  // Fill all empty ones with "-"
  function fillTextFields(emit) {
    let filled = 0, manual = [];

    document.querySelectorAll('textarea, input[type="text"]').forEach(el => {
      if (el.value.trim() !== '') return; // already filled

      const container = el.closest('[data-params],[jsmodel],.freebirdFormviewerViewItemsItemItem');
      const isRequired = !!(
        container?.querySelector('.freebirdFormviewerViewItemsItemRequiredAsterisk') ||
        el.getAttribute('aria-required') === 'true'
      );

      // Check if it's a NIM/nama field (identity — user must fill)
      const label = (container?.querySelector('[role="heading"]')?.innerText || '').toLowerCase();
      const isIdentity = /\bnim\b|nama (mahasiswa|lengkap|anda)/.test(label);

      if (isIdentity && isRequired) {
        manual.push({ el, label: label.slice(0, 50) });
        return;
      }

      // Everything else (saran, dosen pengganti, etc.) → fill with "-"
      typeInto(el, '-');
      filled++;
    });

    if (filled) emit(`text: ${filled} field diisi "-"`, 'ok');
    return manual;
  }

  // ── Checkboxes (just in case) ───────────────────
  function fillCheckboxes(emit) {
    let n = 0;
    document.querySelectorAll('[role="group"]').forEach(grp => {
      const boxes = [...grp.querySelectorAll('[role="checkbox"]')];
      if (!boxes.length) return;
      if (boxes.some(c => c.getAttribute('aria-checked') === 'true')) return;
      const tidakAda = boxes.find(c => c.getAttribute('data-value') === 'Tidak ada')
        || boxes.find(c => (c.closest('[role="presentation"]') || c.parentElement)
          ?.innerText?.toLowerCase().includes('tidak ada'));
      if (fireClick(tidakAda || boxes[0])) n++;
    });
    if (n) emit(`checkbox: ${n} filled`, 'ok');
  }

  // ── Page signature (for transition detection) ───
  function pageSig() {
    return [
      document.querySelectorAll('[role="radiogroup"]').length,
      document.querySelectorAll('[role="radio"]').length,
      document.querySelectorAll('textarea,input[type="text"]').length,
    ].join(':');
  }

  function waitPageChange(oldSig, ms = 15000) {
    return new Promise((res, rej) => {
      const t = Date.now() + ms;
      const iv = setInterval(() => {
        if (pageSig() !== oldSig) { clearInterval(iv); res(); }
        else if (Date.now() > t)  { clearInterval(iv); rej(); }
      }, 250);
    });
  }

  // ── Poll until manual fields filled ─────────────
  function waitManual(fields, ms = 180000) {
    return new Promise(res => {
      const t = Date.now() + ms;
      const iv = setInterval(() => {
        if (fields.every(f => f.el.value.trim())) { clearInterval(iv); res('ok'); }
        else if (Date.now() > t)                   { clearInterval(iv); res('timeout'); }
      }, 500);
    });
  }

  // ── Next/submit button ──────────────────────────
  function getNextBtn() {
    return [...document.querySelectorAll('[role="button"],button')]
      .find(b => /^(berikutnya|next|kirim|submit)$/i.test(b.innerText?.trim()));
  }

  // ── Main page runner ────────────────────────────
  async function runPage(col, autoNext, emit) {
    emit(`halaman baru — target rating ${col}`, 'info');
    await sleep(600);

    fillAllRadiogroups(col, emit);
    await sleep(200);

    const manual = fillTextFields(emit);
    await sleep(150);

    fillCheckboxes(emit);
    await sleep(200);

    // If there are required identity fields, wait for user
    if (manual.length) {
      manual.forEach(f => emit(`isi manual: "${f.label}"`, 'warn'));
      emit(`menunggu ${manual.length} field... akan lanjut otomatis`, 'warn');
      const res = await waitManual(manual);
      if (res === 'timeout') { emit('timeout — jalankan ulang', 'warn'); return; }
      emit('field manual terisi ✓', 'ok');
      await sleep(300);
    }

    if (!autoNext) { emit('selesai — klik next manual', 'done'); return; }

    await sleep(600);
    const btn = getNextBtn();
    if (!btn) { emit('tombol next tidak ditemukan', 'warn'); return; }

    const btnText = btn.innerText.trim();
    emit(`→ ${btnText}`, 'action');
    const sig = pageSig();
    fireClick(btn);

    if (/kirim|submit/i.test(btnText)) {
      emit('submitted ✓', 'done');
      return;
    }

    try {
      await waitPageChange(sig);
      await sleep(900);
      await runPage(col, true, emit);
    } catch {
      emit('halaman tidak berganti — klik next manual', 'warn');
    }
  }

  // ── Message listener ────────────────────────────
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.action === 'run' || msg.action === 'fillOnly') {
      const col = (Number.isInteger(msg.ratingCol) && msg.ratingCol >= 1 && msg.ratingCol <= 10)
        ? msg.ratingCol : 4;
      const emit = (text, type) =>
        chrome.runtime.sendMessage({ type: 'log', text, logType: type }).catch(() => {});
      runPage(col, msg.action === 'run', emit);
      sendResponse({ ok: true });
    }
    return true;
  });

})();
