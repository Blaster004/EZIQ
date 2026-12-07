/* EZIQ — built-in content: subjects, topics, lessons, question bank.
   Everything here is only SEED content. Admins can add / edit / hide any of it from
   the Admin panel; edits are saved in the data layer (js/store.js), not in this file.
   NOTE: nothing in this file is an official board question. */
window.EZ = window.EZ || {};

EZ.SUBJECTS = [{ id: 'ssc-eng-2', name: 'SSC English 2nd Paper', level: 'SSC' }];

/* id, name, icon, colour tone (maps to pastel tiles), lesson (en/bn), hint */
EZ.TOPICS = [
  { id: 'preposition', name: 'Preposition', icon: 'target', tone: 'violet',
    en: 'A preposition shows the relation between a noun/pronoun and another word. Many adjectives, verbs and nouns take a fixed preposition: good AT, afraid OF, fond OF, married TO, depend ON, die OF (a disease) / die FROM (a wound or injury).',
    bn: 'Preposition হলো এমন শব্দ যা noun/pronoun এর সাথে বাক্যের অন্য শব্দের সম্পর্ক বোঝায়। কিছু শব্দের পরে নির্দিষ্ট preposition বসে, যেমন: good at, afraid of, fond of, married to, depend on।',
    tip: 'Learn the fixed pairs as a whole phrase (appropriate word + preposition).' },
  { id: 'connectors', name: 'Connectors', icon: 'link', tone: 'green',
    en: 'Connectors join ideas. Contrast: but, yet, although/though. Reason: because, since, as. Result: so, therefore. Condition: if, unless, or else. Pairs: not only … but also, either … or, neither … nor.',
    bn: 'Connector বাক্য বা ধারণাকে যুক্ত করে। বিপরীত: but, yet, although; কারণ: because, since; ফল: so; শর্ত: if, unless; জোড়া: not only…but also, either…or, neither…nor।',
    tip: 'Ask: is the second idea a contrast, a reason, a result or a condition?' },
  { id: 'substitution', name: 'Substitution Table', icon: 'grid', tone: 'orange',
    en: 'In a substitution table every column must fit the others grammatically. Check agreement (subject–verb), the verb pattern (suggest + that-clause / -ing; prevent + from + -ing; look forward to + -ing) and the right linking words (hardly … when, no sooner … than).',
    bn: 'Substitution table-এ প্রতিটি column ব্যাকরণগতভাবে মিলতে হবে। Subject-verb agreement, verb pattern (prevent from -ing, look forward to -ing) এবং hardly…when, no sooner…than মনে রাখুন।',
    tip: 'Read the whole sentence aloud; a wrong column usually “sounds” wrong.' },
  { id: 'affix', name: 'Suffix & Prefix', icon: 'hash', tone: 'pink',
    en: 'A prefix goes before a root word (un-, in-, im-, il-, ir-, dis-, mis-, re-) and usually changes meaning. A suffix goes after it (-ness, -tion, -ment, -ful, -less, -ous, -en, -ly) and often changes the part of speech.',
    bn: 'Prefix শব্দের আগে বসে (un-, im-, dis-), suffix শব্দের পরে বসে (-ness, -tion, -ful, -less)। Suffix প্রায়ই শব্দের parts of speech বদলে দেয়।',
    tip: 'im- before b/m/p (impossible); il- before l (illegal); ir- before r (irregular).' },
  { id: 'verbs', name: 'Right Form of Verbs', icon: 'edit', tone: 'blue',
    en: 'Choose the verb form that fits the tense, the subject and the clue words. Watch for time clues (every day → present simple; yesterday → past simple; since/for → perfect), conditionals (if + past → would) and “wish” (wish + past).',
    bn: 'Tense, subject এবং clue word দেখে verb-এর সঠিক form বসান। every day → present indefinite; yesterday → past indefinite; since/for → perfect; wish এর পরে past form।',
    tip: 'Underline the time clue first, then pick the tense.' },
  { id: 'completing', name: 'Completing Sentences', icon: 'file', tone: 'cyan',
    en: 'The second part must complete the meaning and the grammar of the first. If-clauses, unless, as soon as, no sooner … than and the more … the more patterns each need a matching clause.',
    bn: 'বাক্যের দ্বিতীয় অংশ প্রথম অংশের অর্থ ও ব্যাকরণ পূর্ণ করবে। If, unless, no sooner…than, the more…the more—এই pattern গুলো মনে রাখুন।',
    tip: 'Decide the meaning of the first half, then match the clause type.' },
  { id: 'tag', name: 'Tag Questions', icon: 'message', tone: 'violet',
    en: 'A positive statement takes a negative tag; a negative statement takes a positive tag. Use the same auxiliary as the statement. Special cases: Let’s … → shall we? Imperative → will you? There is … → isn’t there? Words like never/hardly count as negative.',
    bn: 'Positive বাক্যে negative tag, negative বাক্যে positive tag বসে। Let’s এর পরে shall we? Imperative এর পরে will you? Never/hardly থাকলে বাক্য negative ধরা হয়।',
    tip: 'Flip the polarity, repeat the auxiliary, use a pronoun.' },
  { id: 'narration', name: 'Narration', icon: 'send', tone: 'orange',
    en: 'Direct → indirect speech: remove the quotation marks, use a reporting conjunction (that / if / whether / question word), shift tense one step back (am → was, have → had, will → would) and change pronouns and time/place words. Universal truths stay in present tense.',
    bn: 'Direct থেকে indirect: quotation চিহ্ন তুলে দিন, that/if/whether বসান, tense এক ধাপ পিছিয়ে দিন (am → was, will → would) এবং pronoun ঠিক করুন। চিরন্তন সত্য present tense-এই থাকে।',
    tip: 'Statement → that; yes/no question → if/whether; wh-question → same wh-word; command → to-infinitive.' },
  { id: 'voice', name: 'Voice', icon: 'rotate', tone: 'pink',
    en: 'Active → passive: object becomes subject, use the matching form of “be” + past participle, and (optionally) “by + doer”. Present simple: is/am/are + V3; past simple: was/were + V3; present perfect: has/have been + V3; present continuous: is/am/are being + V3.',
    bn: 'Active থেকে passive: object হয় subject, তারপর be-verb + past participle (V3) বসে। Present perfect → has/have been + V3; present continuous → is/am/are being + V3।',
    tip: 'Keep the tense, change the structure.' },
  { id: 'transformation', name: 'Transformation of Sentences', icon: 'rotate', tone: 'green',
    en: 'Change the form but not the meaning: degrees of comparison (the tallest → no other … as tall as), simple/complex/compound, affirmative ↔ negative, assertive ↔ interrogative/exclamatory, too … to ↔ so … that … cannot.',
    bn: 'অর্থ না বদলে বাক্যের গঠন বদলানো: degree, simple/complex/compound, affirmative-negative, assertive-interrogative-exclamatory। Too…to = so…that…cannot।',
    tip: 'Keep every fact; change only the structure.' },
  { id: 'articles', name: 'Articles', icon: 'book', tone: 'blue',
    en: 'Use “an” before a vowel SOUND (an hour, an MP) and “a” before a consonant sound (a university, a one-eyed man). Use “the” for something specific/unique (the sun, the Ganges, the rich). Use no article with plural/uncountable generalities and most sports.',
    bn: 'Vowel sound-এর আগে an (an hour), consonant sound-এর আগে a (a university)। নির্দিষ্ট বা অদ্বিতীয় কিছুর আগে the (the sun, the Ganges)। খেলার নামের আগে সাধারণত article বসে না।',
    tip: 'Listen to the first SOUND, not the first letter.' },
  { id: 'tense', name: 'Tense', icon: 'clock', tone: 'cyan',
    en: 'Match the verb with the time: habitual → present simple; now → present continuous; started in the past and continues → present perfect (continuous); finished before another past action → past perfect; future before a future time → future perfect. After if/when (future meaning) use the present simple.',
    bn: 'সময়ের সাথে tense মেলান: অভ্যাস → present indefinite; এখন → present continuous; অতীত থেকে চলমান → present perfect (continuous); অতীতের আগের ঘটনা → past perfect।',
    tip: 'Find the time word (since, for, by the time, already) before choosing.' },
  { id: 'sva', name: 'Subject-Verb Agreement', icon: 'check', tone: 'orange',
    en: 'A singular subject takes a singular verb. Each, every, either, neither, one of + singular verb. “Along with / together with / as well as” do not change the verb. Either … or / neither … nor → verb agrees with the nearer subject. Amounts of money/distance/time → singular. “A number of” → plural; “the number of” → singular.',
    bn: 'Singular subject-এর সাথে singular verb। Each/every/either/neither এর পরে singular verb। Along with/with দিয়ে যুক্ত অংশে verb বদলায় না। Either…or এ কাছের subject অনুযায়ী verb।',
    tip: 'Find the real subject; ignore words between it and the verb.' },
  { id: 'punctuation', name: 'Punctuation', icon: 'hash', tone: 'pink',
    en: 'Full stop ends statements, question mark ends questions, comma separates items/clauses and sets off interrupters, apostrophe shows possession (the boys’ room) or contraction (it’s = it is), quotation marks enclose speech. Begin each sentence and every proper noun with a capital letter.',
    bn: 'Full stop বাক্য শেষ করে, প্রশ্নবোধক চিহ্ন প্রশ্নের শেষে বসে, comma আলাদা করে, apostrophe দিয়ে possession বা সংক্ষেপ বোঝায় (it’s = it is)। বাক্যের শুরু ও proper noun-এ capital letter।',
    tip: 'It’s = it is / it has. Its = belongs to it.' },
  { id: 'correction', name: 'Sentence Correction', icon: 'sparkles', tone: 'violet',
    en: 'Common errors: “I am agree” (✗) → “I agree”; “discuss about” (✗) → “discuss”; uncountable nouns (information, advice, news) have no plural and no “a”; double comparatives (“more taller” ✗); wrong verb form after each/every.',
    bn: 'সাধারণ ভুল: I am agree → I agree; discuss about → discuss; information, advice, news uncountable—এদের plural হয় না; more taller ভুল।',
    tip: 'Check agreement, countability and fixed phrases one by one.' }
];

/* Question bank — [question, [4 options], answerIndex, explanation] grouped by topic id */
EZ.QBANK = {
  preposition: [
    ['He is good ___ English grammar.', ['at', 'in', 'on', 'by'], 0, '“Good at” is the fixed phrase for skill.'],
    ['She is afraid ___ snakes.', ['from', 'of', 'with', 'for'], 1, '“Afraid of” is the correct adjective + preposition pair.'],
    ['The book is lying ___ the table.', ['in', 'at', 'on', 'to'], 2, 'Use “on” for something resting on a surface.'],
    ['He was born ___ 2008.', ['on', 'in', 'at', 'by'], 1, 'Use “in” with years, months and seasons.'],
    ['I am fond ___ music.', ['for', 'of', 'in', 'about'], 1, '“Fond of” is the fixed phrase.'],
    ['The class starts ___ 9 o’clock.', ['in', 'on', 'at', 'by'], 2, 'Use “at” with exact clock times.'],
    ['The old man died ___ cholera.', ['of', 'by', 'with', 'in'], 0, 'We die “of” a disease and “from” a wound or injury.'],
    ['She is married ___ a doctor.', ['with', 'to', 'by', 'for'], 1, '“Married to” is correct.']
  ],
  connectors: [
    ['He worked hard, ___ he failed the test.', ['because', 'yet', 'so', 'unless'], 1, '“Yet” shows contrast between working hard and failing.'],
    ['___ he is rich, he is not happy.', ['Although', 'Because', 'Since', 'So'], 0, '“Although” introduces a contrast clause.'],
    ['Work hard, ___ you will fail.', ['and', 'so', 'or else', 'because'], 2, '“Or else” means “otherwise” and warns of a result.'],
    ['He did not come to school ___ he was ill.', ['because', 'but', 'so', 'although'], 0, '“Because” gives the reason.'],
    ['I will go ___ it rains.', ['so that', 'even if', 'hence', 'as'], 1, '“Even if” is a concession: it makes no difference.'],
    ['She is poor ___ honest.', ['so', 'and', 'but', 'for'], 2, '“But” joins two contrasting ideas.'],
    ['Not only the students ___ also the teachers joined the rally.', ['and', 'or', 'nor', 'but'], 3, 'The pair is “not only … but also”.'],
    ['He studied all night, ___ he passed easily.', ['so', 'although', 'unless', 'yet'], 0, '“So” shows a result.']
  ],
  substitution: [
    ['Which sentence is correct?', ['He suggested me to go.', 'He suggested that I should go.', 'He suggested me go.', 'He suggested for me to go.'], 1, 'Suggest takes a that-clause (with should) or an -ing form.'],
    ['Which sentence is correct?', ['Rina, along with her friends, were present.', 'Rina, along with her friends, was present.', 'Rina, along with her friends, are present.', 'Rina along with her friends were present.'], 1, 'The verb agrees with “Rina”; “along with” does not make the subject plural.'],
    ['Which sentence is correct?', ['The sun rise in the east.', 'The sun rises in the east.', 'The sun are rising in the east.', 'The sun rose in the east always.'], 1, 'Universal truths use the present simple with -s for a singular subject.'],
    ['Which sentence is correct?', ['Neither of the boys are present.', 'Neither of the boys were present.', 'Neither of the boys is present.', 'Neither of the boy is present.'], 2, '“Neither of” takes a singular verb.'],
    ['Which sentence is correct?', ['She prevented him to go.', 'She prevented him from going.', 'She prevented him for going.', 'She prevented him go.'], 1, 'Pattern: prevent + object + from + -ing.'],
    ['Which sentence is correct?', ['I look forward to meet you.', 'I look forward to meeting you.', 'I look forward meeting you.', 'I look forward for meet you.'], 1, 'In “look forward to”, “to” is a preposition, so use -ing.'],
    ['Which sentence is correct?', ['Hardly had he arrived than it rained.', 'Hardly he had arrived when it rained.', 'Hardly had he arrived when it rained.', 'Hardly did he arrived when it rained.'], 2, 'Pattern: hardly had + subject + V3 + when.'],
    ['Which sentence is correct?', ['The teacher advised the students work hard.', 'The teacher advised the students to work hard.', 'The teacher advised the students for work hard.', 'The teacher advised the students working hard.'], 1, 'Advise + object + to-infinitive.']
  ],
  affix: [
    ['Add the correct prefix to “happy” to make its opposite.', ['dis-', 'un-', 'in-', 'im-'], 1, 'The opposite is “unhappy”.'],
    ['Which is the noun form of “beautiful”?', ['beautify', 'beautifully', 'beauty', 'beautiness'], 2, 'The noun is “beauty”.'],
    ['Which word means “without care”?', ['careful', 'careless', 'caring', 'uncare'], 1, 'The suffix -less means “without”.'],
    ['Which is the adjective form of “courage”?', ['courageous', 'courageful', 'couraging', 'courageness'], 0, '“Courageous” is the adjective.'],
    ['Which is the opposite of “possible”?', ['unpossible', 'dispossible', 'impossible', 'inpossible'], 2, 'Before p, the prefix in- becomes im-: impossible.'],
    ['Which is the verb form of “strong”?', ['strongly', 'strength', 'strengthen', 'strongen'], 2, 'The suffix -en makes verbs: strengthen.'],
    ['Which is the opposite of “legal”?', ['unlegal', 'illegal', 'inlegal', 'dislegal'], 1, 'Before l, in- becomes il-: illegal.'],
    ['Which is the noun form of “decide”?', ['decided', 'decisive', 'decision', 'deciding'], 2, '“Decision” is the noun.']
  ],
  verbs: [
    ['If I ___ a bird, I would fly to you.', ['am', 'was', 'were', 'be'], 2, 'Unreal present condition uses “were” for all subjects.'],
    ['She ___ to school every day.', ['go', 'goes', 'went', 'going'], 1, '“Every day” signals present simple; third person adds -es.'],
    ['I have ___ my homework already.', ['do', 'did', 'done', 'doing'], 2, 'Present perfect = have + V3 (done).'],
    ['He ___ TV when I called him.', ['watches', 'was watching', 'has watched', 'watch'], 1, 'An action in progress at a past moment → past continuous.'],
    ['By the time we reached the station, the train ___.', ['left', 'has left', 'had left', 'leaves'], 2, 'The earlier past action takes the past perfect.'],
    ['The sun ___ in the east.', ['rise', 'rises', 'rose', 'rising'], 1, 'A universal truth uses present simple.'],
    ['I wish I ___ the answer.', ['know', 'knew', 'known', 'knowing'], 1, '“Wish” + past simple for an unreal present.'],
    ['Neither of the answers ___ correct.', ['are', 'were', 'is', 'be'], 2, '“Neither of” takes a singular verb.']
  ],
  completing: [
    ['If you work hard, ___', ['you will succeed.', 'you succeeded.', 'you would succeeded.', 'you succeeding.'], 0, 'First conditional: if + present, will + verb.'],
    ['He ran fast so that ___', ['he could catch the bus.', 'he catches the bus.', 'he caught not the bus.', 'catch the bus.'], 0, '“So that” shows purpose and takes a modal clause.'],
    ['Unless you hurry, ___', ['you will miss the train.', 'you will not miss the train.', 'you missed the train.', 'you do not miss the train.'], 0, '“Unless” = if not, so the result must be negative for the listener: you will miss it.'],
    ['As soon as the teacher entered, ___', ['the students stood up.', 'the students stand up.', 'the students will stand up.', 'the students standing.'], 0, 'A past event needs a past-tense result clause.'],
    ['Had I known the truth, ___', ['I would have told you.', 'I will tell you.', 'I told you.', 'I would tell you.'], 0, 'Inverted third conditional: had + S + V3 → would have + V3.'],
    ['Though he is rich, ___', ['he is not happy.', 'so he is happy.', 'because he is happy.', 'and he not happy.'], 0, '“Though” needs a contrasting main clause.'],
    ['No sooner had he seen me than ___', ['he ran away.', 'when he ran away.', 'he runs away.', 'he has run away.'], 0, 'Pattern: no sooner had … than + past simple.'],
    ['The more you read, ___', ['the more you learn.', 'the most you learn.', 'more you learned.', 'you learn more the.'], 0, 'Pattern: the more … the more …']
  ],
  tag: [
    ['He is a student, ___?', ['is he', 'isn’t he', 'does he', 'doesn’t he'], 1, 'Positive statement → negative tag with the same auxiliary.'],
    ['They don’t play cricket, ___?', ['do they', 'don’t they', 'did they', 'aren’t they'], 0, 'Negative statement → positive tag.'],
    ['Let’s go for a walk, ___?', ['will we', 'shall we', 'don’t we', 'let us'], 1, 'Let’s … takes “shall we?”.'],
    ['She can swim, ___?', ['can she', 'can’t she', 'does she', 'doesn’t she'], 1, 'Repeat the modal “can” in the negative.'],
    ['You have finished the work, ___?', ['didn’t you', 'don’t you', 'haven’t you', 'aren’t you'], 2, 'The auxiliary “have” is repeated in negative form.'],
    ['Open the window, ___?', ['will you', 'don’t you', 'shall we', 'isn’t it'], 0, 'An imperative usually takes “will you?”.'],
    ['There is a problem, ___?', ['is there', 'isn’t there', 'isn’t it', 'doesn’t it'], 1, 'Use “there” as the tag subject.'],
    ['He never tells a lie, ___?', ['doesn’t he', 'does he', 'is he', 'didn’t he'], 1, '“Never” makes the statement negative, so the tag is positive.']
  ],
  narration: [
    ['He said, “I am tired.” → He said that ___', ['he is tired.', 'he was tired.', 'I was tired.', 'he has been tired.'], 1, 'Present simple shifts to past simple; “I” becomes “he”.'],
    ['She said to me, “Where do you live?” → She asked me ___', ['where I lived.', 'where did I live.', 'that where I lived.', 'where you live.'], 0, 'A wh-question becomes a statement-order clause with a shifted tense.'],
    ['He said, “I have finished.” → He said that ___', ['he has finished.', 'he finished.', 'he had finished.', 'I had finished.'], 2, 'Present perfect shifts to past perfect.'],
    ['The teacher said, “The earth is round.” → The teacher said that ___', ['the earth was round.', 'the earth is round.', 'the earth has been round.', 'earth round is.'], 1, 'Universal truths do not change tense.'],
    ['He said, “Let us go.” → He ___', ['said that let them go.', 'suggested that they should go.', 'told that they go.', 'asked to go.'], 1, '“Let us” becomes “suggested that they should …”.'],
    ['He said to me, “Please help me.” → He ___', ['requested me to help him.', 'said me to help him.', 'asked that help him.', 'requested that I help me.'], 0, 'Polite commands become “requested + object + to-infinitive”.'],
    ['They said, “We will win.” → They said that ___', ['we will win.', 'they will win.', 'they would win.', 'we would win.'], 2, '“Will” shifts to “would”; “we” becomes “they”.'],
    ['She said, “Alas! I am ruined.” → She ___', ['exclaimed with sorrow that she was ruined.', 'said alas that she is ruined.', 'told that she ruined.', 'exclaimed that I was ruined.'], 0, 'Exclamations are reported with “exclaimed with sorrow/joy that …”.']
  ],
  voice: [
    ['They built the bridge. (Passive)', ['The bridge built them.', 'The bridge was built by them.', 'The bridge is built by them.', 'The bridge has been built by them.'], 1, 'Past simple → was/were + V3.'],
    ['She is writing a letter. (Passive)', ['A letter is written by her.', 'A letter was being written by her.', 'A letter is being written by her.', 'A letter has been written by her.'], 2, 'Present continuous → is/am/are being + V3.'],
    ['Who did this? (Passive)', ['By whom was this done?', 'By whom is this done?', 'Who was done this?', 'By who this was done?'], 0, 'Who → By whom; keep the past tense.'],
    ['He has finished the work. (Passive)', ['The work is finished by him.', 'The work was finished by him.', 'The work has been finished by him.', 'The work had been finished by him.'], 2, 'Present perfect → has/have been + V3.'],
    ['People speak English all over the world. (Passive)', ['English is spoken all over the world.', 'English was spoken all over the world.', 'English speaks all over the world.', 'English has spoken all over the world.'], 0, 'Present simple → is/am/are + V3.'],
    ['Open the door. (Passive)', ['The door is opened.', 'Let the door be opened.', 'The door should open.', 'Door opened by you.'], 1, 'Imperatives become “Let + object + be + V3”.'],
    ['I know him. (Passive)', ['He is known by me.', 'He is known to me.', 'He was known to me.', 'He knows me.'], 1, '“Know” takes “to” in the passive: known to me.'],
    ['The boy ate the apple. (Passive)', ['The apple was eaten by the boy.', 'The apple is eaten by the boy.', 'The apple was ate by the boy.', 'The apple had been eaten by the boy.'], 0, 'Past simple passive: was + V3 (eaten).']
  ],
  transformation: [
    ['Rahim is the tallest boy in the class. (Positive degree)', ['No other boy in the class is as tall as Rahim.', 'Rahim is taller than other boys.', 'Rahim is as tall as any boy.', 'Rahim is so tall boy.'], 0, 'Superlative → “No other … as + positive + as”.'],
    ['He is too weak to walk. (Complex)', ['He is so weak that he cannot walk.', 'He is very weak and walks.', 'He is weak enough to walk.', 'He is so weak that he can walk.'], 0, '“Too … to” = “so … that … cannot”.'],
    ['She is very beautiful. (Exclamatory)', ['How beautiful she is!', 'What beautiful she is!', 'How she is beautiful!', 'She is how beautiful!'], 0, 'Adjective-based exclamation uses “How + adjective + subject + verb!”'],
    ['Everybody loves him. (Interrogative)', ['Who does not love him?', 'Who loves him?', 'Does everybody love him?', 'Who do not loves him?'], 0, 'An affirmative assertion becomes a negative rhetorical question.'],
    ['Although he is poor, he is honest. (Simple)', ['In spite of his poverty, he is honest.', 'Despite he is poor, he is honest.', 'Because of poverty, he is honest.', 'In spite of being poor he honest.'], 0, '“In spite of + noun phrase” replaces “although + clause”.'],
    ['Walk fast, or you will miss the bus. (Complex)', ['If you walk fast, you will miss the bus.', 'If you do not walk fast, you will miss the bus.', 'Unless you walk fast, you will not miss the bus.', 'As you walk fast, you miss the bus.'], 1, '“Or” in a command becomes “If you do not …”.'],
    ['He is as clever as his brother. (Comparative, negative)', ['He is cleverer than his brother.', 'His brother is not cleverer than he.', 'He is not cleverer than his brother.', 'His brother is cleverer than he.'], 2, 'A positive “as … as” can be turned into “not … comparative than” while keeping the meaning.'],
    ['I cannot help laughing. (Same meaning)', ['I cannot but laugh.', 'I can but laughing.', 'I cannot laughing but.', 'I can’t but to laugh.'], 0, '“Cannot help + -ing” = “cannot but + base verb”.']
  ],
  articles: [
    ['He is ___ honest man.', ['a', 'an', 'the', 'no article'], 1, '“Honest” starts with a vowel sound (silent h): an honest man.'],
    ['___ sun rises in the east.', ['A', 'An', 'The', 'No article'], 2, 'Unique things take “the”.'],
    ['She is ___ university student.', ['a', 'an', 'the', 'no article'], 0, '“University” begins with the sound /ju:/ — a consonant sound.'],
    ['___ Ganges is a holy river.', ['A', 'An', 'The', 'No article'], 2, 'Names of rivers take “the”.'],
    ['He plays ___ football every evening.', ['a', 'an', 'the', 'no article'], 3, 'Names of games take no article.'],
    ['I saw ___ one-eyed man.', ['a', 'an', 'the', 'no article'], 0, '“One” begins with the consonant sound /w/: a one-eyed man.'],
    ['___ rich should help ___ poor.', ['The, the', 'A, the', 'The, a', 'No article, no article'], 0, '“The + adjective” names a whole class of people.'],
    ['He is ___ MP of our area.', ['a', 'an', 'the', 'no article'], 1, '“MP” starts with the vowel sound /em/: an MP.']
  ],
  tense: [
    ['She ___ to school every day.', ['go', 'goes', 'is going', 'went'], 1, 'A habit → present simple.'],
    ['I ___ him since 2015.', ['know', 'knew', 'have known', 'am knowing'], 2, '“Since” + a point in time → present perfect.'],
    ['When I reached the cinema, the film ___.', ['started', 'has started', 'had started', 'starts'], 2, 'The earlier past action → past perfect.'],
    ['Look! He ___ a letter now.', ['writes', 'is writing', 'wrote', 'has written'], 1, '“Now / Look!” → present continuous.'],
    ['They ___ football yesterday.', ['play', 'are playing', 'played', 'have played'], 2, '“Yesterday” → past simple.'],
    ['By next June, I ___ my SSC exam.', ['will complete', 'will have completed', 'complete', 'completed'], 1, 'A future action finished before a future time → future perfect.'],
    ['I ___ here for two hours.', ['wait', 'am waiting', 'have been waiting', 'waited'], 2, '“For two hours” → present perfect continuous.'],
    ['If it rains tomorrow, we ___ the picnic.', ['cancel', 'will cancel', 'cancelled', 'would cancelled'], 1, 'First conditional: if + present, will + base verb.']
  ],
  sva: [
    ['Neither of them ___ present.', ['are', 'is', 'were', 'be'], 1, '“Neither of” takes a singular verb.'],
    ['The news ___ true.', ['are', 'were', 'is', 'have been'], 2, '“News” is uncountable and singular.'],
    ['Each of the boys ___ a book.', ['have', 'has', 'are having', 'were having'], 1, '“Each” is singular.'],
    ['The teacher, with his students, ___ coming.', ['are', 'is', 'were', 'have'], 1, '“With his students” does not change the subject “teacher”.'],
    ['Ten kilometres ___ a long distance.', ['are', 'is', 'were', 'have'], 1, 'Distances treated as one unit are singular.'],
    ['Either you or he ___ to blame.', ['are', 'is', 'were', 'am'], 1, 'With either … or, the verb agrees with the nearer subject (he).'],
    ['Mathematics ___ my favourite subject.', ['are', 'is', 'were', 'have been'], 1, 'Names of subjects ending in -ics are singular.'],
    ['A number of students ___ absent today.', ['is', 'was', 'are', 'has'], 2, '“A number of” means “several” and takes a plural verb.']
  ],
  punctuation: [
    ['Which sentence is correctly punctuated?', ['“Where are you going” he asked.', '“Where are you going?” he asked.', '“Where are you going,” he asked?', 'Where are you going? he asked.'], 1, 'The question mark goes inside the quotation marks.'],
    ['Which sentence is correct?', ['Its a nice day.', 'It’s a nice day.', 'Its’ a nice day.', 'It’s’ a nice day.'], 1, '“It’s” is the contraction of “it is”.'],
    ['Which sentence is correct?', ['However he, did not come.', 'However, he did not come.', 'However he did, not come.', 'However he did not, come.'], 1, 'A comma follows a sentence-opening “however”.'],
    ['Which sentence is correct?', ['Dhaka the capital of Bangladesh is big.', 'Dhaka, the capital of Bangladesh is big.', 'Dhaka, the capital of Bangladesh, is big.', 'Dhaka the capital, of Bangladesh, is big.'], 2, 'A non-essential phrase is set off by a pair of commas.'],
    ['These are the ___ books.', ['students', 'student’s', 'students’', 'studentss'], 2, 'Plural possessive: students’ (books belonging to several students).'],
    ['Which sentence needs a question mark at the end?', ['Tell me where he lives', 'Do you know where he lives', 'I know where he lives', 'He asked me where she lived'], 1, 'Only the direct question “Do you know …” takes a question mark.'],
    ['Which is correct?', ['I wanted to go; however, it rained.', 'I wanted to go, however; it rained.', 'I wanted to go however, it rained.', 'I wanted to go; however it, rained.'], 0, 'A semicolon precedes “however” when it joins two independent clauses.'],
    ['Which is correct?', ['Rahim said, “i will come.”', 'Rahim said “I will come.”', 'Rahim said, “I will come.”', 'Rahim said: “i will come”'], 2, 'A comma introduces the quote and the quote starts with a capital letter.']
  ],
  correction: [
    ['Choose the correct sentence.', ['I am agree with you.', 'I agree with you.', 'I am agreeing with you.', 'I agreed to with you.'], 1, '“Agree” is a verb, so “am” is not needed.'],
    ['Choose the correct sentence.', ['He is more taller than me.', 'He is taller than I am.', 'He is most taller than I.', 'He is more tall than I am.'], 1, 'Do not use “more” with a comparative adjective.'],
    ['Choose the correct sentence.', ['She discussed about the matter.', 'She discussed on the matter.', 'She discussed the matter.', 'She discussed over the matter.'], 2, '“Discuss” is transitive; it takes no preposition.'],
    ['Choose the correct sentence.', ['The informations are useful.', 'The information is useful.', 'The informations is useful.', 'The information are useful.'], 1, '“Information” is uncountable and singular.'],
    ['Choose the correct sentence.', ['I have a good news.', 'I have a good news for you.', 'I have good news.', 'I have goods news.'], 2, '“News” is uncountable; no article “a”.'],
    ['Choose the correct sentence.', ['He gave me many advices.', 'He gave me some advice.', 'He gave me an advice.', 'He gave me advices.'], 1, '“Advice” is uncountable.'],
    ['Choose the correct sentence.', ['She is married with a doctor.', 'She is married by a doctor.', 'She is married to a doctor.', 'She is married a doctor.'], 2, '“Married to” is the correct pair.'],
    ['Choose the correct sentence.', ['Each of the boys have a pen.', 'Each of the boys has a pen.', 'Each of the boys are having a pen.', 'Each of the boy has a pen.'], 1, '“Each” takes a singular verb.']
  ]
};

/* Small word list for the AI tutor's vocabulary help */
EZ.VOCAB = [
  ['diligent', 'hard-working and careful', 'পরিশ্রমী'], ['abundant', 'existing in large quantities', 'প্রচুর'],
  ['reluctant', 'unwilling', 'অনিচ্ছুক'], ['humble', 'not proud; modest', 'বিনয়ী'],
  ['genuine', 'real; authentic', 'খাঁটি'], ['inevitable', 'certain to happen', 'অনিবার্য'],
  ['punctual', 'on time', 'সময়নিষ্ঠ'], ['obstacle', 'something that blocks progress', 'বাধা'],
  ['ambition', 'a strong desire to achieve something', 'উচ্চাকাঙ্ক্ষা'], ['accurate', 'correct and exact', 'নির্ভুল'],
  ['fluent', 'able to speak smoothly', 'সাবলীল'], ['gratitude', 'feeling of thankfulness', 'কৃতজ্ঞতা'],
  ['persistent', 'continuing firmly', 'অধ্যবসায়ী'], ['vivid', 'bright and clear', 'উজ্জ্বল / স্পষ্ট'],
  ['confident', 'sure of oneself', 'আত্মবিশ্বাসী']
];

EZ.WRITING = {
  paragraph: 'Paragraph: 1) Topic sentence (main idea) → 2) 4–6 supporting sentences with examples → 3) Concluding sentence. Keep one idea, use linking words (first, besides, however, finally).',
  application: 'Application: To (the Principal/Headmaster) → Subject (short, with “for”) → Salutation (Sir/Madam) → Body (who you are, why you write, request) → Closing (Yours obediently) → Your name & class/roll.',
  email: 'Email: Subject line → Greeting (Dear …) → Purpose in the first line → Details in short paragraphs → Polite closing (Best regards) → Name.',
  dialogue: 'Dialogue: Start with a greeting, keep each line short, use question + answer pairs, stay on one topic, close politely.'
};

/* Demo students so boards and communities are not empty on first use. Real accounts are added to these. */
EZ.DEMO_STUDENTS = [
  { id: 'd1', name: 'Tanvir Hasan', xp: 4820, week: 540, month: 1720, acc: .86, spd: 7, rating: 1510, streak: 21, board: 'Dhaka' },
  { id: 'd2', name: 'Sadia Afrin', xp: 4650, week: 610, month: 1660, acc: .88, spd: 8, rating: 1480, streak: 33, board: 'Chattogram' },
  { id: 'd3', name: 'Rakibul Islam', xp: 4430, week: 480, month: 1540, acc: .82, spd: 7, rating: 1445, streak: 12, board: 'Rajshahi' },
  { id: 'd4', name: 'Nusrat Jahan', xp: 3980, week: 520, month: 1390, acc: .8, spd: 9, rating: 1390, streak: 9, board: 'Dhaka' },
  { id: 'd5', name: 'Samiya Akter', xp: 3620, week: 410, month: 1210, acc: .78, spd: 9, rating: 1350, streak: 15, board: 'Cumilla' },
  { id: 'd6', name: 'Rahat Islam', xp: 3310, week: 360, month: 1100, acc: .75, spd: 10, rating: 1310, streak: 6, board: 'Sylhet' },
  { id: 'd7', name: 'Tasnim Hossain', xp: 2950, week: 330, month: 990, acc: .74, spd: 10, rating: 1270, streak: 8, board: 'Dhaka' },
  { id: 'd8', name: 'Fahim Ahmed', xp: 2540, week: 280, month: 870, acc: .7, spd: 11, rating: 1210, streak: 4, board: 'Barishal' },
  { id: 'd9', name: 'Mehnaz Chowdhury', xp: 2210, week: 250, month: 790, acc: .68, spd: 11, rating: 1170, streak: 5, board: 'Chattogram' },
  { id: 'd10', name: 'Arif Rahman', xp: 1890, week: 210, month: 690, acc: .64, spd: 12, rating: 1120, streak: 3, board: 'Mymensingh' },
  { id: 'd11', name: 'Jannat Ferdous', xp: 1540, week: 190, month: 600, acc: .62, spd: 12, rating: 1080, streak: 7, board: 'Rajshahi' },
  { id: 'd12', name: 'Sakib Hasan', xp: 1320, week: 150, month: 480, acc: .58, spd: 13, rating: 1040, streak: 2, board: 'Dhaka' }
];

EZ.BOARDS = ['Dhaka', 'Chattogram', 'Rajshahi', 'Cumilla', 'Sylhet', 'Barishal', 'Jessore', 'Dinajpur', 'Mymensingh', 'Madrasah', 'Technical'];

EZ.LEVELS = [
  { n: 1, name: 'Newbie', at: 0 }, { n: 2, name: 'Learner', at: 200 }, { n: 3, name: 'Practitioner', at: 500 },
  { n: 4, name: 'Explorer', at: 900 }, { n: 5, name: 'Achiever', at: 1600 }, { n: 6, name: 'Scholar', at: 2500 },
  { n: 7, name: 'Expert', at: 3700 }, { n: 8, name: 'Master', at: 5200 }, { n: 9, name: 'Grandmaster', at: 7000 },
  { n: 10, name: 'Legend', at: 9000 }
];

EZ.BADGES = [
  { id: 'first', name: 'First Steps', icon: 'star', desc: 'Answer your first question', test: p => p.solved >= 1 },
  { id: 'q50', name: 'Warm-up', icon: 'bolt', desc: 'Solve 50 questions', test: p => p.solved >= 50 },
  { id: 'q250', name: 'Grammar Grinder', icon: 'layers', desc: 'Solve 250 questions', test: p => p.solved >= 250 },
  { id: 'acc80', name: 'Sharp Mind', icon: 'target', desc: '80%+ accuracy over 30+ questions', test: p => p.solved >= 30 && p.correct / p.solved >= .8 },
  { id: 'streak3', name: 'On Fire', icon: 'flame', desc: '3-day streak', test: p => p.bestStreak >= 3 },
  { id: 'streak7', name: 'Week Warrior', icon: 'flame', desc: '7-day streak', test: p => p.bestStreak >= 7 },
  { id: 'exam1', name: 'Exam Ready', icon: 'file', desc: 'Complete a mock exam', test: p => p.exams.length >= 1 },
  { id: 'win1', name: 'Challenger', icon: 'swords', desc: 'Win a battle', test: p => p.battles.some(b => b.result === 'win') },
  { id: 'win5', name: 'Arena Star', icon: 'trophy', desc: 'Win 5 battles', test: p => p.battles.filter(b => b.result === 'win').length >= 5 },
  { id: 'xp1000', name: 'XP Hunter', icon: 'crown', desc: 'Reach 1,000 XP', test: p => p.xp >= 1000 },
  { id: 'daily', name: 'Daily Doer', icon: 'clock', desc: 'Finish a daily challenge', test: p => (p.dailyDone || []).length >= 1 },
  { id: 'social', name: 'Helper', icon: 'users', desc: 'Post in the community', test: p => (p.posts || 0) >= 1 }
];

/* Compact UI translations (labels the student sees all the time). Content such as lessons has its own Bangla text. */
EZ.I18N = {
  bn: {
    'Dashboard': 'ড্যাশবোর্ড', 'Practice': 'প্র্যাকটিস', 'Quick Practice': 'কুইক প্র্যাকটিস', 'Exams': 'পরীক্ষা',
    'Board Questions': 'বোর্ড প্রশ্ন', 'Battle': 'ব্যাটল', 'Leaderboard': 'লিডারবোর্ড', 'Community': 'কমিউনিটি',
    'EZIQ AI': 'EZIQ এআই', 'Profile': 'প্রোফাইল', 'Settings': 'সেটিংস', 'Admin': 'অ্যাডমিন',
    'Home': 'হোম', 'Ranks': 'র‍্যাঙ্ক', 'Start Practicing': 'প্র্যাকটিস শুরু করুন', 'Explore Questions': 'প্রশ্ন দেখুন',
    'Continue Practicing': 'প্র্যাকটিস চালিয়ে যান', 'Today’s Challenge': 'আজকের চ্যালেঞ্জ', 'Recommended For You': 'আপনার জন্য সুপারিশ',
    'Grammar Practice': 'গ্রামার প্র্যাকটিস', 'Search topics, questions, or anything…': 'টপিক, প্রশ্ন বা যেকোনো কিছু খুঁজুন…',
    'Total Points': 'মোট পয়েন্ট', 'Current Rank': 'বর্তমান র‍্যাঙ্ক', 'Day Streak': 'ডে স্ট্রিক', 'Questions Solved': 'সমাধানকৃত প্রশ্ন',
    'Accuracy': 'নির্ভুলতা', 'Exams Completed': 'সম্পন্ন পরীক্ষা', 'Practice Now': 'এখনই প্র্যাকটিস', 'Start Challenge': 'চ্যালেঞ্জ শুরু',
    'View All': 'সব দেখুন', 'Log out': 'লগ আউট', 'Log in': 'লগ ইন', 'Sign up': 'সাইন আপ', 'Save': 'সংরক্ষণ', 'Cancel': 'বাতিল',
    'Practice Smart. Perform Better.': 'স্মার্টভাবে প্র্যাকটিস করুন। আরও ভালো করুন।'
  }
};
