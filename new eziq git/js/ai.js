/* EZIQ AI — built-in tutor engine.
 * Works fully offline using the lesson + question data (never invents board questions or syllabus facts).
 * If EZ_CONFIG.AI_ENDPOINT is set, messages are sent there first (e.g. a Supabase Edge Function calling an LLM)
 * and this engine is used as the fallback.
 */
(function () {
  const esc = EZ.esc;
  const ai = EZ.ai = {};
  EZ.aiCtx = null; /* { q, picked, topic } set by the practice screen */

  const ALIASES = [
    [/prepos/i, 'preposition'], [/connector|conjunction|linking/i, 'connectors'], [/substitution/i, 'substitution'], [/suffix|prefix|affix/i, 'affix'],
    [/right form|verb form|form of verb/i, 'verbs'], [/completing|complete the sentence/i, 'completing'], [/tag question|question tag|\btag\b/i, 'tag'],
    [/narration|reported speech|indirect speech|direct speech/i, 'narration'], [/voice|passive|active/i, 'voice'], [/transform/i, 'transformation'],
    [/article/i, 'articles'], [/tense/i, 'tense'], [/subject.?verb|agreement|\bsva\b/i, 'sva'], [/punctuat/i, 'punctuation'], [/correction|correct the sentence/i, 'correction']
  ];
  ai.findTopic = (text) => { for (const [re, id] of ALIASES) if (re.test(text)) return id; const t = EZ.topics().find(t => text.toLowerCase().includes(t.name.toLowerCase())); return t ? t.id : null; };

  /* ---------- sentence checker (rule-based; covers common SSC-level errors only) ---------- */
  const V3 = { go: 'goes', do: 'does', have: 'has' };
  const third = (v) => { v = v.toLowerCase(); if (V3[v]) return V3[v]; if (/(s|x|z|ch|sh)$/.test(v)) return v + 'es'; if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + 'ies'; return v + 's'; };
  const BASE = { went: 'go', came: 'come', saw: 'see', ate: 'eat', took: 'take', gave: 'give', did: 'do', made: 'make', got: 'get', ran: 'run', wrote: 'write', said: 'say', knew: 'know' };
  const CMP = 'taller|bigger|better|smaller|faster|stronger|cleverer|higher|longer|shorter|older|younger|richer|poorer|happier|easier|harder|larger|worse|cheaper|nearer';
  const SUP = 'tallest|biggest|best|smallest|fastest|strongest|cleverest|highest|longest|shortest|oldest|youngest|richest|poorest|happiest|easiest|hardest|largest|worst|cheapest|nearest';
  const UNC = { informations: 'information', advices: 'advice', furnitures: 'furniture', equipments: 'equipment', knowledges: 'knowledge', luggages: 'luggage', homeworks: 'homework', newses: 'news', 'a news': 'news', 'an advice': 'advice', 'an information': 'information' };
  const FIX = [
    [/\b(he|she|it)\s+(go|do|have|come|play|read|write|eat|like|want|know|make|take|give|see|get|live|study|watch|work|run|say|think|need|speak)\b/i, (m) => `${m[1]} ${third(m[2])}`, 'With he / she / it (third person singular) the present-simple verb takes -s / -es.'],
    [/\b(he|she|it)\s+don't\b/i, (m) => `${m[1]} doesn't`, 'Use “doesn’t” with he / she / it.'],
    [/\bI\s+has\b/i, () => 'I have', 'Use “have” with “I”.'],
    [/\b(they|we|you)\s+(is|was)\b/i, (m) => `${m[1]} ${m[2].toLowerCase() === 'is' ? 'are' : 'were'}`, 'Use are / were with they, we, you.'],
    [/\bI\s+(is|are)\b/i, () => 'I am', 'Use “am” with “I”.'],
    [/\b(am|is|are|was|were)\s+agree(d)?\b/i, (m) => 'agree', '“Agree” is already a verb — do not add am / is / are.'],
    [/\bdiscuss(ed|es|ing)?\s+about\b/i, (m) => 'discuss' + (m[1] || ''), '“Discuss” takes no preposition (discuss the matter).'],
    [new RegExp('\\bmore\\s+(' + CMP + ')\\b', 'i'), (m) => m[1], 'Do not use “more” together with a comparative adjective.'],
    [new RegExp('\\bmost\\s+(' + SUP + ')\\b', 'i'), (m) => m[1], 'Do not use “most” together with a superlative adjective.'],
    [/\b(didn't|did not)\s+(went|came|saw|ate|took|gave|did|made|got|ran|wrote|said|knew)\b/i, (m) => `${m[1]} ${BASE[m[2].toLowerCase()]}`, 'After “did / didn’t” use the base form of the verb.'],
    [/\b(must|can|could|should|will|would|may|might|shall)\s+to\b/i, (m) => m[1], 'Modal verbs are followed by the base verb without “to”.'],
    [/\bsince\s+(\d+|a|an|two|three|four|five|six|seven|eight|nine|ten)\s+(years?|months?|days?|hours?|weeks?)\b/i, (m) => `for ${m[1]} ${m[2]}`, 'Use “for” with a length of time and “since” with a starting point.'],
    [/\bdepend(s|ed|ing)?\s+(of|from)\b/i, (m) => `depend${m[1] || ''} on`, '“Depend on” is the correct phrase.'],
    [/\bmarried\s+(with|by)\b/i, () => 'married to', '“Married to” is the correct phrase.'],
    [/\bafraid\s+(from|about)\b/i, () => 'afraid of', '“Afraid of” is the correct phrase.'],
    [/\bgood\s+in\s+(english|maths?|science|bangla|grammar)\b/i, (m) => `good at ${m[1]}`, 'Say “good at” a subject.'],
    [/\b(am|is|are)\s+(knowing|wanting|liking|understanding|believing)\b/i, (m) => ({ am: 'I', is: '', are: '' }[m[1].toLowerCase()] ? '' : '') || m[0], '', true],
    [/\bmuch\s+(people|friends|books|students|boys|girls|children)\b/i, (m) => `many ${m[1]}`, 'Use “many” with countable plural nouns.'],
    [/\bhe\s+said\s+me\b/i, () => 'he told me', 'Use “told” with an object (told me); “said” does not take “me” directly.'],
    [/\b(each|everyone|everybody|neither|either|nobody|someone|anyone)\s+(of\s+\w+\s+(?:\w+\s+)?)?(are|have|were)\b/i, (m) => `${m[1]} ${m[2] || ''}${({ are: 'is', have: 'has', were: 'was' })[m[3].toLowerCase()]}`, '“Each / every / neither / either / everyone” take a singular verb.']
  ];
  ai.check = (text) => {
    let s = text.trim(); const issues = [];
    FIX.forEach(([re, fn, why, skip]) => { if (skip) return; const m = s.match(re); if (m) { const to = fn(m); issues.push({ from: m[0], to, why }); s = s.replace(re, to); } });
    Object.keys(UNC).forEach(k => { const re = new RegExp('\\b' + k + '\\b', 'i'); if (re.test(s)) { issues.push({ from: k, to: UNC[k], why: '“' + UNC[k] + '” is uncountable — no plural form and no “a / an”.' }); s = s.replace(re, UNC[k]); } });
    const SOFT_U = /^(uni|use|usu|uti|eu|one|once)/i;
    s = s.replace(/\b(a)\s+([aeiou]\w*)/gi, (m, a, w) => { if (SOFT_U.test(w)) return m; issues.push({ from: m, to: 'an ' + w, why: 'Use “an” before a vowel sound.' }); return (a === 'A' ? 'An ' : 'an ') + w; });
    s = s.replace(/\b(an)\s+([bcdfgjklmnpqrstvwxyz]\w*)/gi, (m, a, w) => { if (/^(hour|honest|honou?r|heir|mp\b|sms)/i.test(w)) return m; issues.push({ from: m, to: 'a ' + w, why: 'Use “a” before a consonant sound.' }); return (a === 'An' ? 'A ' : 'a ') + w; });
    if (/(^|[\s"'(])i(?=[\s,.'!?]|$)/.test(s)) { s = s.replace(/(^|[\s"'(])i(?=[\s,.'!?]|$)/g, '$1I'); issues.push({ from: 'i', to: 'I', why: 'The pronoun “I” is always a capital letter.' }); }
    if (/^[a-z]/.test(s)) { s = s.charAt(0).toUpperCase() + s.slice(1); issues.push({ from: 'start', to: 'capital', why: 'A sentence starts with a capital letter.' }); }
    return { issues, fixed: s };
  };

  /* ---------- reply builders ---------- */
  const P = (lang, en, bn) => (lang === 'bn' ? bn : en);
  const lessonHtml = (t, lang) => `<p><b>${esc(t.name)}</b></p><p class="${lang === 'bn' ? 'bn' : ''}">${esc(lang === 'bn' ? t.bn : t.en)}</p><p>💡 <b>${P(lang, 'Tip', 'টিপস')}:</b> ${esc(t.tip)}</p>`;
  const A = (label, act, data) => `<button class="chip" data-act="${act}" ${Object.keys(data || {}).map(k => `data-${k}="${esc(data[k])}"`).join(' ')}>${label}</button>`;
  const wrap = (html, actions) => ({ html: html + (actions && actions.length ? `<div class="acts">${actions.join('')}</div>` : '') });

  ai.local = function (text, o) {
    o = o || {}; const lang = o.lang || 'en'; const raw = text.trim(); const low = raw.toLowerCase(); const ctx = EZ.aiCtx;
    const u = EZ.me();
    const topicId = ai.findTopic(low) || (ctx && ctx.q && ctx.q.topic) || null; const topic = topicId && EZ.topic(topicId);
    const nMatch = low.match(/\b(\d{1,2})\b/); const n = nMatch ? Math.max(3, Math.min(30, +nMatch[1])) : 10;

    /* grammar check: "check: sentence", "is this correct …", quoted text */
    const chk = raw.match(/^(?:check(?: my answer| this sentence)?|correct(?: this sentence)?|is this correct|fix)\s*[:\-–]\s*(.+)$/i);
    if (chk || o.mode === 'checkText') {
      const r = ai.check(chk ? chk[1] : raw);
      if (!r.issues.length) return wrap(`<p>${P(lang, '✅ I could not find any of the common grammar mistakes I check for in this sentence.', '✅ এই বাক্যে আমার চেনা সাধারণ ব্যাকরণ ভুল খুঁজে পাইনি।')}</p><p class="muted small">${P(lang, 'My checker covers common SSC-level errors only (agreement, a/an, modals, fixed phrases, uncountables…). For anything tricky, confirm with your teacher or textbook.', 'আমার চেকার শুধু সাধারণ SSC-স্তরের ভুল ধরে। জটিল ক্ষেত্রে শিক্ষক বা বই দেখে নিশ্চিত হোন।')}</p>`, [A('📝 ' + P(lang, 'Practice grammar', 'প্র্যাকটিস করুন'), 'ai-route', { to: '/practice' })]);
      return wrap(`<p>${P(lang, 'I found', 'আমি পেয়েছি')} <b>${r.issues.length}</b> ${P(lang, r.issues.length > 1 ? 'issues:' : 'issue:', 'টি সমস্যা:')}</p><ol>${r.issues.map(i => `<li>${esc(i.why)}${i.from.length > 1 && i.from !== 'start' ? ` <code>${esc(i.from)}</code> → <code>${esc(i.to)}</code>` : ''}</li>`).join('')}</ol><p>✅ <b>${P(lang, 'Corrected', 'সংশোধিত')}:</b> ${esc(r.fixed)}</p>`, [A('🎯 ' + P(lang, 'Practice sentence correction', 'Sentence Correction প্র্যাকটিস'), 'ai-practice', { topic: 'correction', n: 5 })]);
    }

    /* quick-action intents */
    if (/^(give me a )?hint\b|\bhint\b/.test(low) && ctx && ctx.q) {
      const q = ctx.q, wrong = q.opts.map((_, i) => i).filter(i => i !== q.ans), drop = EZ.shuffle(wrong).slice(0, 2); const t = EZ.topic(q.topic);
      return wrap(`<p>💡 <b>${P(lang, 'Hint', 'ইঙ্গিত')}:</b> ${esc(t ? t.tip : 'Read the whole sentence and find the clue word.')}</p><p>${P(lang, 'You can safely eliminate', 'এই অপশন দুটি বাদ দিতে পারেন')}: ${drop.map(i => `<code>${esc(q.opts[i])}</code>`).join(', ')}.</p>`, [A(P(lang, 'Explain in Bangla', 'বাংলায় ব্যাখ্যা'), 'ai-send', { text: 'Explain in Bangla' })]);
    }
    if (/\b(explain this|explain the answer|why)\b/.test(low) && ctx && ctx.q) {
      const q = ctx.q, t = EZ.topic(q.topic);
      return wrap(`<p><b>${esc(q.q)}</b></p><p>✅ ${P(lang, 'Correct answer', 'সঠিক উত্তর')}: <b>${esc(q.opts[q.ans])}</b></p><p>${esc(q.exp || '')}</p>${t ? `<p class="${lang === 'bn' ? 'bn' : ''}">📘 ${esc(lang === 'bn' ? t.bn : t.en)}</p>` : ''}`, [A(P(lang, 'Practice this topic', 'এই টপিক প্র্যাকটিস'), 'ai-practice', { topic: q.topic, n: 8 }), A(P(lang, 'Explain in Bangla', 'বাংলায় ব্যাখ্যা'), 'ai-send', { text: 'Explain in Bangla' })]);
    }
    if (/check my answer/.test(low)) {
      if (ctx && ctx.q && ctx.picked != null) { const q = ctx.q, ok = ctx.picked === q.ans; return wrap(ok ? `<p>✅ ${P(lang, 'Correct! You chose', 'সঠিক! আপনি বেছেছেন')} <b>${esc(q.opts[q.ans])}</b>.</p><p>${esc(q.exp || '')}</p>` : `<p>❌ ${P(lang, 'Not quite. You chose', 'ঠিক হয়নি। আপনি বেছেছেন')} <b>${esc(q.opts[ctx.picked])}</b>. ${P(lang, 'The correct answer is', 'সঠিক উত্তর')} <b>${esc(q.opts[q.ans])}</b>.</p><p>${esc(q.exp || '')}</p>`, [A(P(lang, 'Practice this topic', 'এই টপিক প্র্যাকটিস'), 'ai-practice', { topic: q.topic, n: 8 })]); }
      return wrap(`<p>${P(lang, 'Send me a sentence to check, like:', 'চেক করতে একটি বাক্য পাঠান, যেমন:')}</p><p><code>check: He go to school every day.</code></p><p class="muted small">${P(lang, 'Or answer a question in Practice and tap “Ask EZIQ AI”.', 'অথবা Practice-এ একটি প্রশ্নের উত্তর দিয়ে “Ask EZIQ AI” চাপুন।')}</p>`);
    }
    if (/bangla|bengali|বাংলা/.test(low) && !/^(make|generate)/.test(low)) {
      const t = topic || (ctx && ctx.q && EZ.topic(ctx.q.topic)) || (o.lastTopic && EZ.topic(o.lastTopic));
      if (t) return wrap(`<p class="bn"><b>${esc(t.name)}</b></p><p class="bn">${esc(t.bn)}</p><p class="bn">💡 ${esc(t.tip)}</p>`, [A('📝 প্র্যাকটিস করুন', 'ai-practice', { topic: t.id, n: 8 })]);
      return wrap(`<p class="bn">কোন টপিকটি বাংলায় বুঝতে চান? যেমন: <code>Explain Narration in Bangla</code></p>`, EZ.topics().slice(0, 6).map(t => A(t.name, 'ai-send', { text: 'Explain ' + t.name + ' in Bangla' })));
    }
    if (/(generate|give me).*(practice|questions?)|practice questions|more questions/.test(low)) {
      if (!topic) return wrap(`<p>${P(lang, 'Which topic should I generate practice for?', 'কোন টপিকের প্র্যাকটিস চান?')}</p>`, EZ.topics().slice(0, 8).map(t => A(t.name, 'ai-practice', { topic: t.id, n })));
      return wrap(`<p>${P(lang, 'Great — here is a custom practice set for', 'ঠিক আছে — কাস্টম প্র্যাকটিস সেট:')} <b>${esc(topic.name)}</b> (${Math.min(n, EZ.questionsOf(topic.id).length)} ${P(lang, 'questions', 'প্রশ্ন')}). ${P(lang, 'These come from the EZIQ question bank — they are practice questions, not official board questions.', 'এগুলো EZIQ প্রশ্নব্যাংকের প্র্যাকটিস প্রশ্ন, অফিসিয়াল বোর্ড প্রশ্ন নয়।')}</p>`, [A('▶ ' + P(lang, 'Start practice', 'শুরু করুন'), 'ai-practice', { topic: topic.id, n })]);
    }
    if (/(make|create|build).*quiz|quiz me|\bquiz\b/.test(low)) {
      return wrap(`<p>${P(lang, 'Quiz time! I will pick', 'কুইজ শুরু! আমি বাছাই করব')} <b>${n}</b> ${P(lang, 'questions', 'টি প্রশ্ন')}${topic ? ` ${P(lang, 'on', 'টপিক:')} <b>${esc(topic.name)}</b>` : ` ${P(lang, 'from mixed topics', 'মিশ্র টপিক থেকে')}`}.</p>`, [A('▶ ' + P(lang, 'Start quiz', 'কুইজ শুরু'), 'ai-practice', { topic: topic ? topic.id : 'mixed', n })]);
    }
    if (/study (plan|suggest)|what should i (study|practice)|weak|suggest|recommend|improve/.test(low)) {
      const weak = EZ.weakTopics(u);
      if (weak.length) return wrap(`<p>${P(lang, 'Based on your results, focus on these topics first:', 'আপনার ফলাফল অনুযায়ী আগে এই টপিকগুলোতে জোর দিন:')}</p><ol>${weak.slice(0, 4).map(w => `<li><b>${esc(w.t.name)}</b> — ${EZ.pct(w.p.acc)} ${P(lang, 'accuracy', 'নির্ভুলতা')}</li>`).join('')}</ol><p>${P(lang, 'Plan: read the lesson (5 min) → 10 practice questions → review every mistake → retry tomorrow.', 'পরিকল্পনা: লেসন পড়ুন (৫ মিনিট) → ১০টি প্রশ্ন → প্রতিটি ভুল দেখুন → কাল আবার চেষ্টা করুন।')}</p>`, weak.slice(0, 3).map(w => A('▶ ' + w.t.name, 'ai-practice', { topic: w.t.id, n: 10 })));
      const fresh = EZ.topics().map(t => ({ t, p: EZ.topicProgress(t.id) })).sort((a, b) => a.p.pct - b.p.pct).slice(0, 3);
      return wrap(`<p>${P(lang, 'You have no weak topics yet — nice! To keep growing, start with the topics you have practised least:', 'আপনার কোনো দুর্বল টপিক এখনো নেই! কম প্র্যাকটিস করা টপিক দিয়ে শুরু করুন:')}</p>`, fresh.map(x => A('▶ ' + x.t.name, 'ai-practice', { topic: x.t.id, n: 10 })));
    }
    if (/vocab|meaning of|synonym|word of the day|new words?/.test(low)) {
      const m = low.match(/meaning of\s+(\w+)/); const hit = m && EZ.VOCAB.find(v => v[0] === m[1]);
      if (hit) return wrap(`<p><b>${esc(hit[0])}</b> — ${esc(hit[1])}</p><p class="bn">বাংলা: ${esc(hit[2])}</p>`);
      if (m) return wrap(`<p>${P(lang, 'I do not have “' + esc(m[1]) + '” in my built-in word list yet, and I do not want to guess a meaning. Please check a dictionary.', '“' + esc(m[1]) + '” আমার শব্দতালিকায় নেই, তাই অনুমান করে অর্থ বলছি না। অভিধান দেখুন।')}</p>`);
      const pick = EZ.shuffle(EZ.VOCAB).slice(0, 5);
      return wrap(`<p>${P(lang, 'Five useful words for SSC writing:', 'SSC লেখার জন্য ৫টি দরকারি শব্দ:')}</p><ul>${pick.map(v => `<li><b>${esc(v[0])}</b> — ${esc(v[1])} <span class="bn">(${esc(v[2])})</span></li>`).join('')}</ul>`, [A(P(lang, 'More words', 'আরও শব্দ'), 'ai-send', { text: 'vocabulary' })]);
    }
    const wr = /(paragraph|application|email|dialogue|dialog)/.exec(low);
    if (wr && /(write|writing|how|format|guide|help)/.test(low)) { const k = wr[1].replace('dialog', 'dialogue'); return wrap(`<p>✍️ ${esc(EZ.WRITING[k])}</p><p class="muted small">${P(lang, 'Want me to check a sentence from your writing? Send: check: your sentence', 'লেখার কোনো বাক্য চেক করাতে চান? লিখুন: check: আপনার বাক্য')}</p>`); }
    const explicit = ai.findTopic(low);
    if ((explicit && (/(explain|what is|what are|rule|how|learn|teach|tell me|help)/.test(low) || low.length < 40)) || (topic && /\b(explain|rules?)\b/.test(low))) {
      EZ.aiCtx = EZ.aiCtx || {}; o.setTopic && o.setTopic(topic.id);
      const ex = EZ.questionsOf(topic.id).slice(0, 2).map(q => `<li>${esc(q.q)} → <b>${esc(q.opts[q.ans])}</b></li>`).join('');
      return wrap(lessonHtml(topic, lang) + (ex ? `<p>${P(lang, 'Examples', 'উদাহরণ')}:</p><ul>${ex}</ul>` : ''), [A('▶ ' + P(lang, 'Practice', 'প্র্যাকটিস'), 'ai-practice', { topic: topic.id, n: 8 }), A(P(lang, 'Explain in Bangla', 'বাংলায় ব্যাখ্যা'), 'ai-send', { text: 'Explain ' + topic.name + ' in Bangla' }), A(P(lang, 'Make a quiz', 'কুইজ'), 'ai-send', { text: 'Make a quiz on ' + topic.name })]);
    }
    if (/^(hi|hello|hey|salam|assalam)/.test(low) || /who are you|what can you do|help$/.test(low)) {
      return wrap(`<p>${P(lang, 'Hi ' + esc(EZ.first(u && u.name)) + '! I’m <b>EZIQ AI</b>, your SSC English tutor. I can:', 'হ্যালো ' + esc(EZ.first(u && u.name)) + '! আমি <b>EZIQ AI</b>, আপনার SSC ইংলিশ টিউটর। আমি পারি:')}</p><ul><li>${P(lang, 'Explain any grammar topic (English or Bangla)', 'যেকোনো গ্রামার টপিক ব্যাখ্যা করতে (ইংরেজি/বাংলা)')}</li><li>${P(lang, 'Check a sentence: <code>check: He go to school</code>', 'বাক্য চেক করতে: <code>check: He go to school</code>')}</li><li>${P(lang, 'Give hints & explain answers', 'হিন্ট ও উত্তরের ব্যাখ্যা দিতে')}</li><li>${P(lang, 'Generate practice sets and quizzes', 'প্র্যাকটিস সেট ও কুইজ বানাতে')}</li><li>${P(lang, 'Suggest what to study next', 'পরবর্তীতে কী পড়বেন তা বলতে')}</li></ul>`);
    }
    return wrap(`<p>${P(lang, 'I’m not sure I can answer that reliably, and I don’t want to guess — especially about syllabus or board-exam facts. Here’s what I can do well:', 'আমি এটি নির্ভরযোগ্যভাবে উত্তর দিতে পারছি না, আর বিশেষ করে সিলেবাস বা বোর্ড পরীক্ষার তথ্যে অনুমান করতে চাই না। আমি যা ভালো পারি:')}</p>`, [A(P(lang, 'Explain a topic', 'টপিক ব্যাখ্যা'), 'ai-send', { text: 'Explain Tense' }), A(P(lang, 'Check a sentence', 'বাক্য চেক'), 'ai-send', { text: 'check my answer' }), A(P(lang, 'Study suggestions', 'পড়ার পরামর্শ'), 'ai-send', { text: 'What should I study?' }), A(P(lang, 'Make a quiz', 'কুইজ'), 'ai-send', { text: 'Make a quiz' })]);
  };

  /* ask(): remote endpoint first (if configured), local engine otherwise */
  const mdHtml = (t) => { let h = esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>'); const out = []; let list = false; h.split('\n').forEach(l => { const m = l.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/); if (m) { if (!list) { out.push('<ul>'); list = true; } out.push('<li>' + m[1] + '</li>'); } else { if (list) { out.push('</ul>'); list = false; } if (l.trim()) out.push('<p>' + l + '</p>'); } }); if (list) out.push('</ul>'); return out.join(''); };
  const plain = (h) => String(h || '').replace(/<br\s*\/?>/g, '\n').replace(/<\/(p|li)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
  ai.remoteOk = null;
  ai.ask = async function (text, o) {
    const ep = (window.EZ_CONFIG || {}).AI_ENDPOINT;
    if (ep && ai.remoteOk !== false && EZ.cloud && EZ.sb) {
      try {
        const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 30000);
        const { data } = await EZ.sb.auth.getSession(); const tok = data && data.session ? data.session.access_token : null; if (!tok) throw new Error('no session');
        const hist = ((EZ.me() || {}).aiChat || []).slice(-11, -1).map(m => ({ role: m.role === 'me' ? 'me' : 'ai', text: m.role === 'me' ? m.text : plain(m.html) })).filter(m => m.text);
        const r = await fetch(ep, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok, apikey: window.EZ_CONFIG.SUPABASE_ANON_KEY }, signal: ctrl.signal, body: JSON.stringify({ message: text, lang: (o && o.lang) || 'en', history: hist, context: EZ.aiCtx && EZ.aiCtx.q ? { question: EZ.aiCtx.q.q, options: EZ.aiCtx.q.opts } : null }) });
        clearTimeout(to); const j = await r.json().catch(() => ({}));
        if (r.ok && j.reply) { ai.remoteOk = true; return { html: mdHtml(j.reply), smart: true }; }
        if (j && j.error === 'no_key') ai.remoteOk = false;
      } catch (e) { /* fall through to local tutor */ }
    }
    await new Promise(r => setTimeout(r, 380 + Math.random() * 300));
    return ai.local(text, o);
  };
  /* read an answer aloud (Bangla or English) */
  let speaking = null;
  ai.speak = (el) => {
    if (!('speechSynthesis' in window)) return EZ.ui.toast('Your browser cannot read text aloud.', 'bad'); const ss = window.speechSynthesis;
    if (speaking === el) { ss.cancel(); speaking = null; el.classList.remove('on'); return; } ss.cancel(); document.querySelectorAll('.spk.on').forEach(b => b.classList.remove('on'));
    const txt = plain(el.closest('.msg').innerHTML.replace(/<button[\s\S]*?<\/button>/g, '')); const bn = (txt.match(/[ঀ-৿]/g) || []).length > txt.length * .25; const u = new SpeechSynthesisUtterance(txt.slice(0, 1800)); u.lang = bn ? 'bn-BD' : 'en-US'; u.rate = bn ? .95 : .98;
    const vs = ss.getVoices(); const v = vs.find(x => x.lang.replace('_', '-').toLowerCase() === u.lang.toLowerCase()) || vs.find(x => x.lang.toLowerCase().startsWith(bn ? 'bn' : 'en')); if (v) u.voice = v; else if (bn) EZ.ui.toast('No Bangla voice found on this device — install one in your system speech settings, or use Chrome/Edge.', 'bad');
    u.onend = u.onerror = () => { speaking = null; el.classList.remove('on'); }; speaking = el; el.classList.add('on'); ss.speak(u);
  };
  EZ.on('ai-speak', (el) => ai.speak(el));

  EZ.on('ai-practice', (el) => { const t = el.dataset.topic, n = +el.dataset.n || 10; EZ.startSession({ kind: 'practice', topics: t === 'mixed' ? null : [t], count: n, title: t === 'mixed' ? 'AI Quiz' : (EZ.topic(t) || {}).name + ' Practice' }); });
  EZ.on('ai-route', (el) => EZ.go(el.dataset.to));
})();
