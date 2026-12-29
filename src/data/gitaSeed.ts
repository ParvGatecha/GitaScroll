// src/data/gitaSeed.ts
import type {
  ArtworkKey,
  JourneyStepData,
  TopicData,
} from '../types/gita.ts';

/**
 * Exact canonical 701-verse Bhagavad Gita structure across all 18 chapters
 * (complete recension from bhagwadgita.info including Chapter 13 Verse 1).
 * Sum: 47+72+43+42+29+47+30+28+34+42+55+20+35+27+20+24+28+78 = 701.
 */
export const CANONICAL_CHAPTER_VERSE_COUNTS: Record<number, number> = {
  1: 47,
  2: 72,
  3: 43,
  4: 42,
  5: 29,
  6: 47,
  7: 30,
  8: 28,
  9: 34,
  10: 42,
  11: 55,
  12: 20,
  13: 35,
  14: 27,
  15: 20,
  16: 24,
  17: 28,
  18: 78,
};

export function computeCanonicalIndex(chapterNumber: number, verseNumber: number): number {
  let offset = 0;
  for (let ch = 1; ch < chapterNumber; ch++) {
    offset += CANONICAL_CHAPTER_VERSE_COUNTS[ch] ?? 0;
  }
  return offset + verseNumber;
}

export interface SeedChapter {
  chapterNumber: number;
  titleSanskrit: string;
  titleHindi: string;
  titleEnglish: string;
  transliteration: string;
  summaryEnglish: string;
  summaryHindi: string;
  verseCount: number;
  themeArtwork: ArtworkKey;
}

export const SEED_CHAPTERS: SeedChapter[] = [
  {
    chapterNumber: 1,
    titleSanskrit: 'अर्जुनविषादयोगः',
    titleHindi: 'अर्जुन विषाद योग',
    titleEnglish: 'The Yoga of Arjuna’s Dejection',
    transliteration: 'Arjuna Viṣāda Yoga',
    summaryEnglish:
      'On the field of Kurukshetra, Arjuna beholds his teachers and relatives and is overcome with grief, doubt, and moral conflict—setting the stage for Krishna’s timeless counsel.',
    summaryHindi:
      'कुरुक्षेत्र के मैदान में अपने गुरुजनों और स्वजनों को देखकर अर्जुन विषाद और मोह से भर उठते हैं, जहाँ से श्रीकृष्ण के दिव्य उपदेश का आरंभ होता है।',
    verseCount: 47,
    themeArtwork: 'chariot',
  },
  {
    chapterNumber: 2,
    titleSanskrit: 'सांख्ययोगः',
    titleHindi: 'सांख्य योग',
    titleEnglish: 'The Yoga of Knowledge & Steadfast Wisdom',
    transliteration: 'Sāṅkhya Yoga',
    summaryEnglish:
      'Sri Krishna introduces the immortality of the soul (Atman), the path of selfless action (Karma Yoga), and the portrait of a person of steady wisdom (Sthitaprajna).',
    summaryHindi:
      'श्रीकृष्ण आत्मा की अमरता, निष्काम कर्मयोग और स्थितप्रज्ञ व्यक्ति के लक्षणों का गहन बोध कराते हैं।',
    verseCount: 72,
    themeArtwork: 'flute',
  },
  {
    chapterNumber: 3,
    titleSanskrit: 'कर्मयोगः',
    titleHindi: 'कर्म योग',
    titleEnglish: 'The Yoga of Selfless Action',
    transliteration: 'Karma Yoga',
    summaryEnglish:
      'Action is inescapable in life. Performed with sincerity, awareness, and service rather than selfish craving, work itself becomes a spiritual discipline.',
    summaryHindi:
      'जीवन में कर्म अनिवार्य है। जब कर्म निःस्वार्थ भाव, कर्तव्यनिष्ठा और लोकसंग्रह के लिए किया जाए, तो वही योग बन जाता है।',
    verseCount: 43,
    themeArtwork: 'chariot',
  },
  {
    chapterNumber: 4,
    titleSanskrit: 'ज्ञानकर्मसंन्यासयोगः',
    titleHindi: 'ज्ञान कर्म संन्यास योग',
    titleEnglish: 'The Yoga of Wisdom & Renunciation in Action',
    transliteration: 'Jñāna Karma Sannyāsa Yoga',
    summaryEnglish:
      'Krishna reveals the timeless lineage of yoga, the principle of divine descent whenever dharma declines, and how wisdom purifies every action.',
    summaryHindi:
      'श्रीकृष्ण योग की सनातन परंपरा, धर्म की रक्षा हेतु अवतार के सिद्धांत और ज्ञान की पावन शक्ति का वर्णन करते हैं।',
    verseCount: 42,
    themeArtwork: 'lamp',
  },
  {
    chapterNumber: 5,
    titleSanskrit: 'कर्मसंन्यासयोगः',
    titleHindi: 'कर्म संन्यास योग',
    titleEnglish: 'The Yoga of Renunciation',
    transliteration: 'Karma Sannyāsa Yoga',
    summaryEnglish:
      'True renunciation is not fleeing responsibilities, but acting in the world like a lotus leaf untouched by water—seeing the same essence in all beings.',
    summaryHindi:
      'सच्चा संन्यास कर्तव्यों से पलायन नहीं, बल्कि कमल के पत्ते की भांति अनासक्त रहकर समदृष्टि से कर्म करना है।',
    verseCount: 29,
    themeArtwork: 'lotus',
  },
  {
    chapterNumber: 6,
    titleSanskrit: 'आत्मसंयमयोगः',
    titleHindi: 'ध्यान योग',
    titleEnglish: 'The Yoga of Meditation & Self-Mastery',
    transliteration: 'Dhyāna Yoga',
    summaryEnglish:
      'The mind can be your greatest friend or your sharpest adversary. Through balanced habits, regular practice (abhyasa), and detachment (vairagya), the restless mind finds stillness.',
    summaryHindi:
      'मन ही मनुष्य का सबसे बड़ा मित्र और शत्रु है। संतुलित जीवन, निरंतर अभ्यास और वैराग्य से चंचल मन को शांत किया जा सकता है।',
    verseCount: 47,
    themeArtwork: 'lotus',
  },
  {
    chapterNumber: 7,
    titleSanskrit: 'ज्ञानविज्ञानयोगः',
    titleHindi: 'ज्ञान विज्ञान योग',
    titleEnglish: 'The Yoga of Knowledge & Realization',
    transliteration: 'Jñāna Vijñāna Yoga',
    summaryEnglish:
      'Krishna explains how the entire universe is strung upon the Divine like pearls on a single thread, and how sincere seekers transcend illusion.',
    summaryHindi:
      'श्रीकृष्ण बताते हैं कि संपूर्ण ब्रह्मांड धागे में पिरोए मोतियों की भांति परमात्मा में स्थित है।',
    verseCount: 30,
    themeArtwork: 'cosmos',
  },
  {
    chapterNumber: 8,
    titleSanskrit: 'अक्षरब्रह्मयोगः',
    titleHindi: 'अक्षर ब्रह्म योग',
    titleEnglish: 'The Yoga of the Imperishable Absolute',
    transliteration: 'Akṣara Brahma Yoga',
    summaryEnglish:
      'Whatever we dwell upon throughout life shapes our consciousness at every threshold. Daily remembrance steadies the heart across time and change.',
    summaryHindi:
      'मनुष्य जीवन भर जिस भाव का चिंतन करता है, वही उसकी चेतना को गढ़ता है। निरंतर स्मरण से मन स्थिर रहता है।',
    verseCount: 28,
    themeArtwork: 'cosmos',
  },
  {
    chapterNumber: 9,
    titleSanskrit: 'राजविद्याराजगुह्ययोगः',
    titleHindi: 'राजविद्या राजगुह्य योग',
    titleEnglish: 'The Yoga of Royal Knowledge & Sovereign Secret',
    transliteration: 'Rāja Vidyā Rāja Guhya Yoga',
    summaryEnglish:
      'Devotion does not require grand wealth or status—even a leaf, a flower, a fruit, or water offered with love is accepted with grace.',
    summaryHindi:
      'सच्ची भक्ति के लिए वैभव नहीं, केवल प्रेमपूर्ण हृदय चाहिए। प्रेम से अर्पित एक पत्ता, फूल, फल या जल भी स्वीकार होता है।',
    verseCount: 34,
    themeArtwork: 'flute',
  },
  {
    chapterNumber: 10,
    titleSanskrit: 'विभूतियोगः',
    titleHindi: 'विभूति योग',
    titleEnglish: 'The Yoga of Divine Glories',
    transliteration: 'Vibhūti Yoga',
    summaryEnglish:
      'Every spark of beauty, brilliance, courage, and wisdom in creation is a reflection of one inexhaustible source dwelling within the heart of all beings.',
    summaryHindi:
      'सृष्टि में जहाँ कहीं भी सौंदर्य, तेज, साहस और ऐश्वर्य है, वह उसी एक परम स्रोत की विभूति का अंश है।',
    verseCount: 42,
    themeArtwork: 'cosmos',
  },
  {
    chapterNumber: 11,
    titleSanskrit: 'विश्वरूपदर्शनयोगः',
    titleHindi: 'विश्वरूप दर्शन योग',
    titleEnglish: 'The Yoga of the Vision of the Universal Form',
    transliteration: 'Viśvarūpa Darśana Yoga',
    summaryEnglish:
      'Arjuna beholds the awe-inspiring cosmic form containing all worlds and times, learning humility, wonder, and wholehearted devotion.',
    summaryHindi:
      'अर्जुन समस्त लोकों और काल को समाहित किए हुए दिव्य विश्वरूप का दर्शन करते हैं और अनन्य भक्ति का महत्व समझते हैं।',
    verseCount: 55,
    themeArtwork: 'cosmos',
  },
  {
    chapterNumber: 12,
    titleSanskrit: 'भक्तियोगः',
    titleHindi: 'भक्ति योग',
    titleEnglish: 'The Yoga of Devotion',
    transliteration: 'Bhakti Yoga',
    summaryEnglish:
      'A gentle, luminous chapter detailing the qualities of a true devotee: free from ill-will, compassionate, forgiving, calm in joy and sorrow, and inwardly content.',
    summaryHindi:
      'भक्ति योग का यह मधुर अध्याय सच्चे भक्त के गुणों—करुणा, क्षमा, समभाव और निर्वैरता—का सुंदर चित्रण करता है।',
    verseCount: 20,
    themeArtwork: 'lamp',
  },
  {
    chapterNumber: 13,
    titleSanskrit: 'क्षेत्रक्षेत्रज्ञविभागयोगः',
    titleHindi: 'क्षेत्र क्षेत्रज्ञ विभाग योग',
    titleEnglish: 'The Yoga of the Field & the Knower',
    transliteration: 'Kṣetra Kṣetrajña Vibhāga Yoga',
    summaryEnglish:
      'Distinguishing the ever-changing body and mind (the field) from the silent witness consciousness (the knower), cultivated through humility and clarity.',
    summaryHindi:
      'परिवर्तनशील शरीर-मन (क्षेत्र) और साक्षी चेतना (क्षेत्रज्ञ) के भेद तथा विनम्रता व अहिंसा जैसे ज्ञान के गुणों का विवेचन।',
    verseCount: 35,
    themeArtwork: 'lotus',
  },
  {
    chapterNumber: 14,
    titleSanskrit: 'गुणत्रयविभागयोगः',
    titleHindi: 'गुणत्रय विभाग योग',
    titleEnglish: 'The Yoga of the Three Gunas',
    transliteration: 'Guṇatraya Vibhāga Yoga',
    summaryEnglish:
      'Understanding the three subtle energies of nature—Sattva (clarity), Rajas (restless drive), and Tamas (inertia)—and rising into serene equanimity.',
    summaryHindi:
      'प्रकृति के तीन गुणों—सत्त्व, रजस् और तमस्—के प्रभाव को समझकर गुणातीत समभाव प्राप्त करने का मार्ग।',
    verseCount: 27,
    themeArtwork: 'cosmos',
  },
  {
    chapterNumber: 15,
    titleSanskrit: 'पुरुषोत्तमयोगः',
    titleHindi: 'पुरुषोत्तम योग',
    titleEnglish: 'The Yoga of the Supreme Spirit',
    transliteration: 'Puruṣottama Yoga',
    summaryEnglish:
      'Using the metaphor of the inverted cosmic banyan tree, Krishna illuminates the indwelling Self seated in every heart as the source of memory, knowledge, and insight.',
    summaryHindi:
      'संसार रूपी अश्वत्थ वृक्ष के रूपक द्वारा श्रीकृष्ण प्रत्येक हृदय में विराजमान परम चेतना का बोध कराते हैं।',
    verseCount: 20,
    themeArtwork: 'flute',
  },
  {
    chapterNumber: 16,
    titleSanskrit: 'दैवासुरसम्पद्विभागयोगः',
    titleHindi: 'दैवासुर सम्पद् विभाग योग',
    titleEnglish: 'The Yoga of Divine & Destructive Qualities',
    transliteration: 'Daivāsura Sampad Vibhāga Yoga',
    summaryEnglish:
      'A candid psychological mirror contrasting liberating traits—fearlessness, truthfulness, compassion—against the three gates of inner ruin: lust, anger, and greed.',
    summaryHindi:
      'निर्भयता, सत्य, करुणा जैसी दैवी संपदा तथा काम, क्रोध और लोभ जैसे विनाशकारी द्वारों का स्पष्ट विवेचन।',
    verseCount: 24,
    themeArtwork: 'lamp',
  },
  {
    chapterNumber: 17,
    titleSanskrit: 'श्रद्धात्रयविभागयोगः',
    titleHindi: 'श्रद्धात्रय विभाग योग',
    titleEnglish: 'The Yoga of the Threefold Faith',
    transliteration: 'Śraddhātraya Vibhāga Yoga',
    summaryEnglish:
      'Our deepest faith shapes who we become—reflected in our daily choices of nourishment, truthful and gentle speech, discipline, and selfless giving.',
    summaryHindi:
      'मनुष्य की श्रद्धा ही उसका स्वरूप गढ़ती है, जो उसके आहार, मधुर-सत्य वाणी, तप और दान में प्रकट होती है।',
    verseCount: 28,
    themeArtwork: 'lotus',
  },
  {
    chapterNumber: 18,
    titleSanskrit: 'मोक्षसंन्यासयोगः',
    titleHindi: 'मोक्ष संन्यास योग',
    titleEnglish: 'The Yoga of Liberation & Surrender',
    transliteration: 'Mokṣa Sannyāsa Yoga',
    summaryEnglish:
      'The grand synthesis of the Gita: aligning action with one’s authentic nature (svadharma), acting with clarity and courage, and resting in fearless trust.',
    summaryHindi:
      'संपूर्ण गीता का सार: अपने स्वभाव के अनुरूप कर्तव्य-पालन, विवेकपूर्ण निर्णय और निर्भय समर्पण से परम शांति की प्राप्ति।',
    verseCount: 78,
    themeArtwork: 'chariot',
  },
];

export const SEED_TOPICS: TopicData[] = [
  {
    slug: 'peace',
    nameEnglish: 'Peace of Mind',
    nameHindi: 'मानसिक शांति',
    description: 'Calming anxiety, overthinking, and emotional turbulence through equanimity.',
  },
  {
    slug: 'karma',
    nameEnglish: 'Career & Purpose',
    nameHindi: 'कर्म और उद्देश्य',
    description: 'Performing meaningful work with excellence while releasing fear of results.',
  },
  {
    slug: 'relationships',
    nameEnglish: 'Relationships',
    nameHindi: 'संबंध और करुणा',
    description: 'Cultivating compassion, forgiveness, gentle speech, and healthy boundaries.',
  },
  {
    slug: 'discipline',
    nameEnglish: 'Discipline',
    nameHindi: 'आत्म-अनुशासन',
    description: 'Mastering the restless mind through daily habits, balance, and resilience.',
  },
  {
    slug: 'devotion',
    nameEnglish: 'Spiritual Growth',
    nameHindi: 'आध्यात्मिक विकास',
    description: 'Deepening gratitude, inner trust, and awareness of the sacred in everyday life.',
  },
  {
    slug: 'awareness',
    nameEnglish: 'Self-Awareness',
    nameHindi: 'आत्म-जागरूकता',
    description: 'Understanding attachment, anger, identity, and the witnessing consciousness.',
  },
];

export interface SeedVerse {
  chapterNumber: number;
  verseNumber: number;
  sanskrit: string;
  transliteration: string;
  speaker: string;
  artworkKey: ArtworkKey;
  sourceAttribution: string;
  translations: {
    language: 'en' | 'hi';
    translator: string;
    text: string;
    license: string;
    isDefault: boolean;
  }[];
  explanations: {
    language: 'en' | 'hi';
    meaning: string;
    practicalApplication: string;
    commentarySource: string;
  }[];
  topics: string[];
}

export const SEED_VERSES: SeedVerse[] = [
  // CHAPTER 2 - Featured first in Discover & iconic core verses
  {
    chapterNumber: 2,
    verseNumber: 47,
    sanskrit: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥',
    transliteration: 'karmaṇy-evādhikāras te mā phaleṣu kadācana\nmā karma-phala-hetur bhūr mā te saṅgo ’stv akarmaṇi',
    speaker: 'Sri Krishna',
    artworkKey: 'flute',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English (after Classical Commentary)',
        text: 'You have a right to perform your actions, but never to the fruits of those actions. Let not the reward be your sole motive, nor let yourself be drawn into inaction.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'en',
        translator: 'Swami Sivananda (Traditional English)',
        text: 'Thy right is to work only, but never with its fruits; let not the fruits of action be thy motive, nor let thy attachment be to inaction.',
        license: 'Public Domain',
        isDefault: false,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'तुम्हारा अधिकार केवल कर्म करने में है, उसके फलों में कभी नहीं। तुम कर्मफल की कामना से प्रेरित न हो और न ही अकर्मण्यता में तुम्हारी आसक्ति हो।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Focus wholeheartedly on the quality and sincerity of your effort rather than becoming anxious about outcomes outside your control.',
        practicalApplication: 'Give your undivided attention to one important task today without obsessively checking metrics, praise, or results. Excellence grows when fear of failure steps aside.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'परिणाम की चिंता में उलझने के बजाय अपने कर्म की गुणवत्ता और ईमानदारी पर पूरा ध्यान केंद्रित करें।',
        practicalApplication: 'आज अपने सबसे महत्वपूर्ण कार्य को बिना किसी भय या अपेक्षा के पूरी निष्ठा से करें। जब फल की व्याकुलता कम होती है, तब प्रदर्शन और शांति दोनों बढ़ते हैं।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['karma', 'peace', 'discipline'],
  },
  // CHAPTER 1
  {
    chapterNumber: 1,
    verseNumber: 1,
    sanskrit: 'धृतराष्ट्र उवाच।\nधर्मक्षेत्रे कुरुक्षेत्रे समवेता युयुत्सवः।\nमामकाः पाण्डवाश्चैव किमकुर्वत सञ्जय॥',
    transliteration: 'dhṛtarāṣṭra uvāca\ndharma-kṣetre kuru-kṣetre samavetā yuyutsavaḥ\nmāmakāḥ pāṇḍavāś caiva kim akurvata sañjaya',
    speaker: 'Dhritarashtra',
    artworkKey: 'chariot',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Dhritarashtra asked: O Sanjaya, assembled on the sacred field of Kurukshetra, eager for battle, what did my sons and the sons of Pandu do?',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'धृतराष्ट्र ने कहा: हे संजय! धर्मभूमि कुरुक्षेत्र में युद्ध की इच्छा से एकत्र हुए मेरे पुत्रों और पांडवों ने क्या किया?',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'The Gita opens with Dharma-kshetra—the field of righteousness—reminding us that life’s deepest battles occur within conscience between bias and fairness.',
        practicalApplication: 'Notice today where narrow self-interest (“my side”) clouds your judgment, and step back to look at a situation from the standpoint of fairness and integrity.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'गीता का प्रारंभ ‘धर्मक्षेत्र’ शब्द से होता है, जो दर्शाता है कि जीवन का वास्तविक संग्राम स्वार्थ और धर्म (न्याय) के बीच चलता है।',
        practicalApplication: 'आज किसी भी निर्णय में केवल पक्षपात के बजाय सत्य और न्याय की दृष्टि से सोचने का अभ्यास करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['awareness', 'karma'],
  },
  {
    chapterNumber: 1,
    verseNumber: 2,
    sanskrit: 'सञ्जय उवाच।\nदृष्ट्वा तु पाण्डवानीकं व्यूढं दुर्योधनस्तदा।\nआचार्यमुपसङ्गम्य राजा वचनमब्रवीत्॥',
    transliteration: 'sañjaya uvāca\ndṛṣṭvā tu pāṇḍavānīkaṁ vyūḍhaṁ duryodhanas tadā\nācāryam upasaṅgamya rājā vacanam abravīt',
    speaker: 'Sanjaya',
    artworkKey: 'chariot',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Sanjaya said: Seeing the Pandava army arrayed in battle formation, King Duryodhana approached his teacher Drona and spoke these words.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'संजय ने कहा: उस समय राजा दुर्योधन ने व्यूह रचना में खड़ी पांडवों की सेना को देखकर अपने आचार्य द्रोण के पास जाकर यह वचन कहा।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Even with a larger army, Duryodhana feels quiet insecurity when facing disciplined opponents and rushes to his teacher for reassurance.',
        practicalApplication: 'When outward pressure triggers anxiety, pause and check whether you are reacting from quiet fear rather than grounded clarity.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'विशाल सेना होने के बावजूद अनुशासित पांडवों को देखकर दुर्योधन के मन में भीतर की बेचैनी उभरती है और वह आचार्य के पास जाता है।',
        practicalApplication: 'जब बाहरी चुनौती मन में बेचैनी पैदा करे, तो जल्दबाज़ी में बोलने के बजाय शांत होकर अपनी स्थिति का आकलन करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['awareness', 'discipline'],
  },
  {
    chapterNumber: 1,
    verseNumber: 3,
    sanskrit: 'पश्यैतां पाण्डुपुत्राणामाचार्य महतीं चमूम्।\nव्यूढां द्रुपदपुत्रेण तव शिष्येण धीमता॥',
    transliteration: 'paśyaitāṁ pāṇḍu-putrāṇām ācārya mahatīṁ camūm\nvyūḍhāṁ drupada-putreṇa tava śiṣyeṇa dhīmatā',
    speaker: 'Duryodhana',
    artworkKey: 'chariot',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Behold, O teacher, this mighty army of the sons of Pandu, skillfully arrayed for battle by your talented disciple, the son of Drupada.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'हे आचार्य! आपके बुद्धिमान शिष्य द्रुपदपुत्र धृष्टद्युम्न द्वारा व्यूहाकार खड़ी की गई पांडुपुत्रों की इस विशाल सेना को देखिए।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Duryodhana subtly reminds Drona of an old rivalry by naming Drupada’s son—showing how ego uses pointed words to stir emotion in others.',
        practicalApplication: 'Speak directly and honestly today instead of using subtle reminders or resentment to influence someone’s loyalty.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'दुर्योधन द्रुपदपुत्र का नाम लेकर द्रोणाचार्य को पुरानी शत्रुता की याद दिलाता है—यह दर्शाता है कि अहंकार कैसे शब्दों से भावनाएँ भड़काता है।',
        practicalApplication: 'आज संवाद में कटाक्ष या पुराने गिले-शिकवे जगाने के बजाय स्पष्ट और सच्ची बात कहें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['awareness', 'relationships'],
  },
  {
    chapterNumber: 1,
    verseNumber: 4,
    sanskrit: 'अत्र शूरा महेष्वासा भीमार्जुनसमा युधि।\nयुयुधानो विराटश्च द्रुपदश्च महारथः॥',
    transliteration: 'atra śūrā maheṣv-āsā bhīmārjuna-samā yudhi\nyuyudhāno virāṭaś ca drupadaś ca mahā-rathaḥ',
    speaker: 'Duryodhana',
    artworkKey: 'chariot',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Here are mighty archers and heroes equal in battle to Bhima and Arjuna: Yuyudhana (Satyaki), Virata, and the great warrior Drupada.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'इस सेना में बड़े धनुष वाले अनेक शूरवीर हैं जो युद्ध में भीम और अर्जुन के समान हैं—जैसे युयुधान, विराट और महारथी द्रुपद।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Before taking stock of his own side, Duryodhana first counts the strengths of his rivals—a classic habit of an anxious, comparing mind.',
        practicalApplication: 'Notice when constant comparison magnifies obstacles in your head, and redirect your focus toward steady preparation.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'अपनी शक्ति देखने से पहले दुर्योधन विरोधियों के योद्धाओं की गिनती करता है—चिंतित मन अक्सर दूसरों की ताकत को बड़ा करके देखता है।',
        practicalApplication: 'दूसरों से तुलना करके घबराने के बजाय आज अपनी तैयारी और स्थिरता पर ध्यान लगाएँ।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['peace', 'awareness'],
  },
  {
    chapterNumber: 1,
    verseNumber: 5,
    sanskrit: 'धृष्टकेतुश्चेकितानः काशिराजश्च वीर्यवान्।\nपुरुजित्कुन्तिभोजश्च शैब्यश्च नरपुङ्गवः॥',
    transliteration: 'dhṛṣṭaketuś cekitānaḥ kāśirājaś ca vīryavān\npurujit kuntibhojaś ca śaibyaś ca nara-puṅgavaḥ',
    speaker: 'Duryodhana',
    artworkKey: 'chariot',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'There are also Dhrishtaketu, Chekitana, the valiant King of Kashi, Purujit, Kuntibhoja, and Shaibya, the noblest among men.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'धृष्टकेतु, चेकितान, बलवान काशिराज, पुरुजित, कुंतिभोज और मनुष्यों में श्रेष्ठ शैब्य भी यहाँ स्थित हैं।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Great allies gathered on the side of Dharma remind us that principled character naturally attracts trustworthy companions.',
        practicalApplication: 'Invest in relationships grounded in shared values and integrity—they become your quiet strength during difficult seasons.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'धर्म के पक्ष में एकत्र श्रेष्ठ योद्धा हमें सिखाते हैं कि सत्यनिष्ठा और सद्गुण स्वाभाविक रूप से विश्वसनीय साथियों को आकर्षित करते हैं।',
        practicalApplication: 'ऐसे संबंधों को पोषित करें जो समान मूल्यों और ईमानदारी पर टिके हों—कठिन समय में वही सबसे बड़ा संबल बनते हैं।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['relationships', 'karma'],
  },
  {
    chapterNumber: 1,
    verseNumber: 47,
    sanskrit: 'एवमुक्त्वार्जुनः सङ्ख्ये रथोपस्थ उपाविशत्।\nविसृज्य सशरं चापं शोकसंविग्नमानसः॥',
    transliteration: 'evam uktvārjunaḥ saṅkhye rathopastha upāviśat\nvisṛjya sa-śaraṁ cāpaṁ śoka-saṁvigna-mānasaḥ',
    speaker: 'Sanjaya',
    artworkKey: 'chariot',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Having spoken thus on the battlefield, Arjuna cast aside his bow and arrows and sat down on the seat of his chariot, his mind overwhelmed with grief.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'रणभूमि में ऐसा कहकर शोक से व्याकुल मन वाले अर्जुन धनुष-बाण त्यागकर रथ के पिछले भाग में बैठ गए।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Even the most capable person can reach a moment of breakdown and confusion. Honest vulnerability is not failure—it is the doorway where real wisdom begins.',
        practicalApplication: 'When you feel overwhelmed, pause instead of pretending everything is fine. Acknowledge your confusion clearly so you can seek grounded perspective.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'अत्यंत सक्षम व्यक्ति भी कभी-कभी गहरे भ्रम और विषाद से घिर सकता है। अपनी स्थिति को ईमानदारी से स्वीकारना ही वास्तविक ज्ञान का प्रथम द्वार है।',
        practicalApplication: 'जब मन बहुत भारी हो, तो जल्दबाज़ी में प्रतिक्रिया न दें—एक पल ठहरें और शांत चित्त से मार्गदर्शन खोजें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['peace', 'awareness'],
  },
  // CHAPTER 2 continued
  {
    chapterNumber: 2,
    verseNumber: 14,
    sanskrit: 'मात्रास्पर्शास्तु कौन्तेय शीतोष्णसुखदुःखदाः।\nआगमापायिनोऽनित्यास्तांस्तितिक्षस्व भारत॥',
    transliteration: 'mātrā-sparśās tu kaunteya śītoṣṇa-sukha-duḥkha-dāḥ\nāgamāpāyino ’nityās tāṁs titikṣasva bhārata',
    speaker: 'Sri Krishna',
    artworkKey: 'lotus',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'O son of Kunti, the contact of the senses with their objects brings sensations of cold and heat, pleasure and pain. They come and go and are impermanent; learn to endure them with steadiness.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'हे कुंतीपुत्र! इंद्रियों के विषयों से होने वाले सुख-दुःख और सर्दी-गर्मी के अनुभव आने-जाने वाले तथा अनित्य हैं। हे भारत, उन्हें धैर्यपूर्वक सहन करो।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Emotional highs and lows move like passing seasons. Suffering deepens when we assume a painful moment will last forever.',
        practicalApplication: 'The next time frustration, rejection, or worry hits, remind yourself gently: “This season will pass.” Stay grounded without reacting impulsively.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'सुख और दुःख मौसम की तरह बदलते रहते हैं। कठिनाई के क्षण में यह स्मरण रखना कि यह अवस्था स्थायी नहीं है, मन को अद्भुत शक्ति देता है।',
        practicalApplication: 'जब भी तनाव या निराशा घेर ले, एक गहरी साँस लें और याद रखें कि यह समय भी बीत जाएगा।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['peace', 'discipline', 'awareness'],
  },
  {
    chapterNumber: 2,
    verseNumber: 20,
    sanskrit: 'न जायते म्रियते वा कदाचिन्नायं भूत्वा भविता वा न भूयः।\nअजो नित्यः शाश्वतोऽयं पुराणो न हन्यते हन्यमाने शरीरे॥',
    transliteration: 'na jāyate mriyate vā kadācin nāyaṁ bhūtvā bhavitā vā na bhūyaḥ\najo nityaḥ śāśvato ’yaṁ purāṇo na hanyate hanyamāne śarīre',
    speaker: 'Sri Krishna',
    artworkKey: 'cosmos',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'The soul is neither born, nor does it ever die; nor having once existed does it ever cease to be. Unborn, eternal, timeless, and ancient, it is not slain when the body is slain.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'आत्मा न कभी जन्म लेती है और न कभी मरती है। यह अजन्मा, नित्य, शाश्वत और पुरातन है; शरीर के नष्ट होने पर भी इसका नाश नहीं होता।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Your deepest essence is larger than temporary roles, setbacks, or physical change. Connecting with this inner stillness dissolves existential fear.',
        practicalApplication: 'Spend three quiet minutes today noticing the calm awareness behind your thoughts—separate from your job title, worries, or mistakes.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'हमारा वास्तविक स्वरूप अस्थायी परिस्थितियों और भय से परे है। इस आंतरिक स्थिरता का बोध जीवन में निर्भयता लाता है।',
        practicalApplication: 'आज कुछ मिनट मौन बैठकर अपने विचारों को साक्षी भाव से देखें और अपने भीतर की शांत चेतना को अनुभव करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['awareness', 'devotion', 'peace'],
  },
  {
    chapterNumber: 2,
    verseNumber: 48,
    sanskrit: 'योगस्थः कुरु कर्माणि सङ्गं त्यक्त्वा धनञ्जय।\nसिद्ध्यसिद्ध्योः समो भूत्वा समत्वं योग उच्यते॥',
    transliteration: 'yoga-sthaḥ kuru karmāṇi saṅgaṁ tyaktvā dhanañjaya\nsiddhy-asiddhyoḥ samo bhūtvā samatvaṁ yoga ucyate',
    speaker: 'Sri Krishna',
    artworkKey: 'lotus',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Steadfast in yoga, O Arjuna, perform your actions abandoning selfish attachment, remaining balanced in success and failure. This evenness of mind is called yoga.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'हे धनंजय! आसक्ति को त्यागकर तथा सफलता और असफलता में समान भाव रखते हुए योग में स्थित होकर कर्म करो। मन की इसी समता को योग कहते हैं।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Krishna defines yoga simply as Samatvam—inner equilibrium. Neither inflated by praise nor crushed by defeat, a steady mind acts with clarity.',
        practicalApplication: 'Whether you receive great news or a setback today, practice keeping your inner balance steady before deciding your next move.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'श्रीकृष्ण समत्व यानी मानसिक संतुलन को ही सच्चा योग कहते हैं—न जीत का अहंकार और न हार की निराशा।',
        practicalApplication: 'आज किसी प्रशंसा या आलोचना पर तुरंत बहने के बजाय शांत संतुलन बनाए रखने का अभ्यास करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['peace', 'karma', 'discipline'],
  },
  {
    chapterNumber: 2,
    verseNumber: 62,
    sanskrit: 'ध्यायतो विषयान्पुंसः सङ्गस्तेषूपजायते।\nसङ्गात्सञ्जायते कामः कामात्क्रोधोऽभिजायते॥',
    transliteration: 'dhyāyato viṣayān puṁsaḥ saṅgas teṣūpajāyate\nsaṅgāt sañjāyate kāmaḥ kāmāt krodho ’bhijāyate',
    speaker: 'Sri Krishna',
    artworkKey: 'lamp',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'When a person dwells constantly on objects of desire, attachment arises. From attachment springs intense craving, and when craving is thwarted, anger is born.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'विषयों का निरंतर चिंतन करने से मनुष्य की उनमें आसक्ति हो जाती है। आसक्ति से कामना उत्पन्न होती है और कामना में बाधा आने से क्रोध जन्म लेता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'This verse maps the psychology of overthinking and anger: obsessive brooding turns a preference into a demand, and unmet demands explode into anger.',
        practicalApplication: 'Catch a repetitive loop of comparison or craving early—before it hardens into frustration. Redirect your attention toward something constructive.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'यह श्लोक क्रोध और अशांति का मनोविज्ञान समझाता है: बार-बार किसी चीज़ के बारे में सोचने से आसक्ति बढ़ती है, और अपेक्षा पूरी न होने पर क्रोध उत्पन्न होता है।',
        practicalApplication: 'जब मन किसी बात पर बार-बार उलझने लगे, तो सचेत होकर उस विचार-श्रृंखला को वहीं विराम दें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['awareness', 'peace', 'relationships'],
  },
  {
    chapterNumber: 2,
    verseNumber: 70,
    sanskrit: 'आपूर्यमाणमचलप्रतिष्ठं समुद्रमापः प्रविशन्ति यद्वत्।\nतद्वत्कामा यं प्रविशन्ति सर्वे स शान्तिमाप्नोति न कामकामी॥',
    transliteration: 'āpūryamāṇam acala-pratiṣṭhaṁ samudram āpaḥ praviśanti yadvat\ntadvat kāmā yaṁ praviśanti sarve sa śāntim āpnoti na kāma-kāmī',
    speaker: 'Sri Krishna',
    artworkKey: 'lotus',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Just as rivers flow into the ocean, which remains ever full and undisturbed, so too the person into whom all desires enter without disturbing their stillness attains peace—not the one who chases every craving.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'जैसे अनेक नदियाँ जल से भरे अचल समुद्र में समा जाती हैं पर वह विचलित नहीं होता, वैसे ही जिसके भीतर सभी इच्छाएँ बिना अशांति के समा जाती हैं, वही परम शांति पाता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Peace does not come from satisfying every passing impulse; it comes from becoming deep and steady like an ocean, observing impulses without being swept away.',
        practicalApplication: 'Pause before making an impulsive purchase or reaction today. Notice the desire arise and dissolve while your inner calm stays intact.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'सच्ची शांति हर इच्छा के पीछे भागने से नहीं, बल्कि समुद्र जैसी आंतरिक गहराई और स्थिरता विकसित करने से मिलती है।',
        practicalApplication: 'आज किसी तात्कालिक आवेश में आकर निर्णय लेने के बजाय एक मिनट रुककर शांत भाव से देखें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['peace', 'discipline'],
  },
  // CHAPTER 3
  {
    chapterNumber: 3,
    verseNumber: 19,
    sanskrit: 'तस्मादसक्तः सततं कार्यं कर्म समाचर।\nअसक्तो ह्याचरन्कर्म परमाप्नोति पूरुषः॥',
    transliteration: 'tasmād asaktaḥ satataṁ kāryaṁ karma samācara\nasakto hy ācaran karma param āpnoti pūruṣaḥ',
    speaker: 'Sri Krishna',
    artworkKey: 'chariot',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Therefore, without selfish attachment, steadily perform the duty that is yours to do; for by acting without attachment, one attains the highest freedom.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'इसलिए अनासक्त होकर निरंतर अपने कर्तव्य कर्म को भलीभांति करो, क्योंकि अनासक्त भाव से कर्म करने वाला मनुष्य परम पद को प्राप्त होता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Detachment does not mean indifference or laziness. It means caring deeply about doing the right thing well, without letting ego or applause dictate your worth.',
        practicalApplication: 'Identify one responsibility you have been avoiding and complete it cleanly today, simply because it matters.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'अनासक्ति का अर्थ उदासीनता नहीं, बल्कि अहंकार और स्वार्थ से मुक्त होकर अपने कर्तव्य को श्रेष्ठ ढंग से निभाना है।',
        practicalApplication: 'आज किसी ऐसे जरूरी काम को पूरा करें जिसे आप टाल रहे थे, बिना किसी बाहरी प्रशंसा की अपेक्षा के।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['karma', 'discipline'],
  },
  {
    chapterNumber: 3,
    verseNumber: 21,
    sanskrit: 'यद्यदाचरति श्रेष्ठस्तत्तदेवेतरो जनः।\nस यत्प्रमाणं कुरुते लोकस्तदनुवर्तते॥',
    transliteration: 'yad yad ācarati śreṣṭhas tat tad evetaro janaḥ\nsa yat pramāṇaṁ kurute lokas tad anuvartate',
    speaker: 'Sri Krishna',
    artworkKey: 'chariot',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Whatever standards a noble person sets by their conduct, others naturally follow. Whatever example they live by becomes the measure for the world.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'श्रेष्ठ व्यक्ति जैसा आचरण करता है, अन्य लोग भी वैसा ही अनुसरण करते हैं। वह जो आदर्श प्रस्तुत करता है, समाज उसी पर चलता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'True leadership is silent integrity. People around us—family, colleagues, friends—absorb far more from our daily example than from our advice.',
        practicalApplication: 'Model the patience, punctuality, or kindness you wish to see in your team or home today.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'सच्चा नेतृत्व उपदेशों से नहीं, बल्कि स्वयं के आचरण से होता है। परिवार और कार्यक्षेत्र में हमारे व्यवहार का गहरा प्रभाव पड़ता है।',
        practicalApplication: 'आज दूसरों से जिस धैर्य और ईमानदारी की अपेक्षा आप रखते हैं, उसे सबसे पहले अपने व्यवहार में उतारें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['karma', 'relationships', 'discipline'],
  },
  {
    chapterNumber: 3,
    verseNumber: 35,
    sanskrit: 'श्रेयान्स्वधर्मो विगुणः परधर्मात्स्वनुष्ठितात्।\nस्वधर्मे निधनं श्रेयः परधर्मो भयावहः॥',
    transliteration: 'śreyān sva-dharmo viguṇaḥ para-dharmāt sv-anuṣṭhitāt\nsva-dharme nidhanaṁ śreyaḥ para-dharmo bhayāvahaḥ',
    speaker: 'Sri Krishna',
    artworkKey: 'flute',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'It is far better to live your own authentic duty, even imperfectly, than to imitate another’s path flawlessly. Walking your own calling brings growth; borrowing another’s brings inner fear.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'दूसरे के धर्म का भलीभांति पालन करने की अपेक्षा अपने स्वधर्म का पालन करना—चाहे उसमें कुछ त्रुटि ही क्यों न हो—अधिक श्रेष्ठ है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Imitating someone else’s career or lifestyle breeds quiet anxiety. Growth blossoms when you honor your own strengths, temperament, and genuine calling.',
        practicalApplication: 'Stop comparing your timeline with someone else’s highlight reel today. Ask: “What work feels genuinely aligned with my strengths?”',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'दूसरों की नकल करके जीवन जीने से भीतर असंतोष और भय बढ़ता है। अपनी स्वाभाविक प्रतिभा और कर्तव्य के मार्ग पर चलना ही सच्ची प्रगति है।',
        practicalApplication: 'आज किसी और से तुलना करने के बजाय अपने मूल कौशल और उद्देश्य को निखारने पर ध्यान दें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['karma', 'awareness'],
  },
  // CHAPTER 4
  {
    chapterNumber: 4,
    verseNumber: 7,
    sanskrit: 'यदा यदा हि धर्मस्य ग्लानिर्भवति भारत।\nअभ्युत्थानमधर्मस्य तदात्मानं सृजाम्यहम्॥',
    transliteration: 'yadā yadā hi dharmasya glānir bhavati bhārata\nabhyutthānam adharmasya tadātmānaṁ sṛjāmy aham',
    speaker: 'Sri Krishna',
    artworkKey: 'lamp',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Whenever righteousness declines and unrighteousness rises, O Arjuna, at that time I manifest Myself in the world.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'हे भारत! जब-जब धर्म की हानि होती है और अधर्म बढ़ता है, तब-तब मैं स्वयं को प्रकट करता हूँ।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Goodness and moral renewal are built into the fabric of existence. Even in dark times, conscience and dharma awaken anew.',
        practicalApplication: 'Instead of feeling hopeless about what is broken around you, become a quiet force for fairness in your own corner of the world.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'सत्य और धर्म की ऊर्जा कभी समाप्त नहीं होती। कठिन परिस्थितियों में भी सद्भाव और न्याय का पुनः उदय होता है।',
        practicalApplication: 'निराशा के बजाय अपने आसपास ईमानदारी और करुणा का छोटा-सा दीप जलाएँ।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['devotion', 'karma'],
  },
  {
    chapterNumber: 4,
    verseNumber: 38,
    sanskrit: 'न हि ज्ञानेन सदृशं पवित्रमिह विद्यते।\nतत्स्वयं योगसंसिद्धः कालेनात्मनि विन्दति॥',
    transliteration: 'na hi jñānena sadṛśaṁ pavitram iha vidyate\ntat svayaṁ yoga-saṁsiddhaḥ kālenātmani vindati',
    speaker: 'Sri Krishna',
    artworkKey: 'lamp',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'In this world, there is nothing as purifying as true wisdom. One who practices yoga steadily discovers that wisdom naturally within themselves in due time.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'इस संसार में ज्ञान के समान पवित्र करने वाला कुछ भी नहीं है। योग का निरंतर अभ्यास करने वाला साधक समय आने पर इसे अपने भीतर ही पा लेता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Real clarity clears away confusion, prejudice, and fear. Wisdom is not hurried—it ripens quietly through steady reflection and lived experience.',
        practicalApplication: 'Dedicate 10 minutes today to genuine learning or deep reading, free from distractions.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'सच्चा ज्ञान मन के सभी संदेहों और मलिनताओं को दूर कर देता है। यह निरंतर अभ्यास और स्वाध्याय से भीतर खिलता है।',
        practicalApplication: 'आज कम से कम 10 मिनट किसी सार्थक ग्रंथ या विचार के शांत स्वाध्याय को दें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['awareness', 'devotion'],
  },
  // CHAPTER 5
  {
    chapterNumber: 5,
    verseNumber: 10,
    sanskrit: 'ब्रह्मण्याधाय कर्माणि सङ्गं त्यक्त्वा करोति यः।\nलिप्यते न स पापेन पद्मपत्रमिवाम्भसा॥',
    transliteration: 'brahmaṇy ādhāya karmāṇi saṅgaṁ tyaktvā karoti yaḥ\nlipyate na sa pāpena padma-patram ivāmbhasā',
    speaker: 'Sri Krishna',
    artworkKey: 'lotus',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'One who acts offering all efforts to the Supreme, letting go of selfish clinging, remains untouched by taint—just as a lotus leaf remains untouched by water.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'जो व्यक्ति आसक्ति त्यागकर समस्त कर्म परमात्मा को अर्पित करते हुए करता है, वह जल में रहने वाले कमल के पत्ते की भांति दोषों से अलिप्त रहता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'You can be fully engaged in modern work, family, and ambition without letting stress or cynicism soak into your spirit—like water beading cleanly off a lotus leaf.',
        practicalApplication: 'At the end of your workday today, consciously release lingering office stress instead of carrying it into your evening.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'संसार के बीच रहकर भी हम तनाव और नकारात्मकता से अछूते रह सकते हैं—जैसे कमल का पत्ता पानी में रहकर भी गीला नहीं होता।',
        practicalApplication: 'दिन के काम के बाद उसकी थकान और चिंताओं को वहीं छोड़कर घर व परिवार के साथ वर्तमान क्षण में रहें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['peace', 'karma', 'awareness'],
  },
  {
    chapterNumber: 5,
    verseNumber: 18,
    sanskrit: 'विद्याविनयसम्पन्ने ब्राह्मणे गवि हस्तिनि।\nशुनि चैव श्वपाके च पण्डिताः समदर्शिनः॥',
    transliteration: 'vidyā-vinaya-sampanne brāhmaṇe gavi hastini\nśuni caiva śvapāke ca paṇḍitāḥ sama-darśinaḥ',
    speaker: 'Sri Krishna',
    artworkKey: 'lotus',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'The truly wise see with equal vision a learned and humble scholar, a cow, an elephant, a dog, and an outcaste alike.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'ज्ञानी जन विद्या और विनय से संपन्न विद्वान, गाय, हाथी, कुत्ते और चांडाल—सभी में समान चेतना का दर्शन करते हैं।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Real wisdom dissolves superiority and prejudice. Every living being carries the same spark of consciousness and deserves dignity.',
        practicalApplication: 'Treat everyone you meet today—from senior leaders to service workers—with the same warmth, respect, and attentiveness.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'सच्चे ज्ञान की कसौटी समदृष्टि है। हर जीव और हर मनुष्य में एक ही चेतना का वास है।',
        practicalApplication: 'आज अपने संपर्क में आने वाले प्रत्येक व्यक्ति से समान सम्मान और विनम्रता के साथ व्यवहार करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['relationships', 'awareness', 'devotion'],
  },
  // CHAPTER 6
  {
    chapterNumber: 6,
    verseNumber: 5,
    sanskrit: 'उद्धरेदात्मनात्मानं नात्मानमवसादयेत्।\nआत्मैव ह्यात्मनो बन्धुरात्मैव रिपुरात्मनः॥',
    transliteration: 'uddhared ātmanātmānaṁ nātmānam avasādayet\nātmaiva hy ātmano bandhur ātmaiva ripur ātmanaḥ',
    speaker: 'Sri Krishna',
    artworkKey: 'lotus',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Lift yourself by your own self; never degrade or belittle yourself. For the mind alone is your closest friend, and the mind alone can become your greatest enemy.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'मनुष्य को स्वयं ही अपना उद्धार करना चाहिए और अपने को कभी नीचे नहीं गिराना चाहिए, क्योंकि मन ही अपना सबसे बड़ा मित्र है और मन ही अपना शत्रु है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Self-compassion and self-responsibility go hand in hand. Harsh self-criticism drains your strength, while disciplined encouragement elevates your entire life.',
        practicalApplication: 'Notice your inner self-talk today. Replace one harsh self-judgment with a calm, constructive next step.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'आत्म-विश्वास और आत्म-अनुशासन से ही व्यक्ति आगे बढ़ता है। स्वयं को कोसने के बजाय अपने मन को सकारात्मक दिशा में प्रशिक्षित करें।',
        practicalApplication: 'आज अपने प्रति कठोर आलोचना की जगह एक मित्र की तरह स्वयं को प्रोत्साहित करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['discipline', 'awareness', 'peace'],
  },
  {
    chapterNumber: 6,
    verseNumber: 17,
    sanskrit: 'युक्ताहारविहारस्य युक्तचेष्टस्य कर्मसु।\nयुक्तस्वप्नावबोधस्य योगो भवति दुःखहा॥',
    transliteration: 'yuktāhāra-vihārasya yukta-ceṣṭasya karmasu\nyukta-svapnāvabodhasya yogo bhavati duḥkha-hā',
    speaker: 'Sri Krishna',
    artworkKey: 'lotus',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'For one who is balanced in eating and recreation, balanced in work and effort, and balanced in sleep and waking, yoga becomes the destroyer of sorrow.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'जिसका आहार-विहार संतुलित है, कर्मों में चेष्टा नियमित है और सोने-जागने का समय संयमित है, उसी का योग सब दुःखों का नाश करने वाला होता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Spiritual clarity is deeply grounded in physical balance. Burnout, excess, and chronic exhaustion disturb the mind; sustainable rhythm heals it.',
        practicalApplication: 'Choose one simple rhythm to protect today—a nourished meal without screens, a brisk walk, or shutting down devices 30 minutes before sleep.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'मानसिक शांति का आधार संतुलित दिनचर्या है। अतिशय परिश्रम या आलस्य दोनों से बचकर मध्यम मार्ग अपनाने से दुःख कम होते हैं।',
        practicalApplication: 'आज अपने भोजन, विश्राम और नींद के समय में एक छोटा-सा संतुलित सुधार करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['discipline', 'peace'],
  },
  {
    chapterNumber: 6,
    verseNumber: 35,
    sanskrit: 'असंशयं महाबाहो मनो दुर्निग्रहं चलम्।\nअभ्यासेन तु कौन्तेय वैराग्येण च गृह्यते॥',
    transliteration: 'asaṁśayaṁ mahā-bāho mano durnigrahaṁ calam\nabhyāsena tu kaunteya vairāgyeṇa ca gṛhyate',
    speaker: 'Sri Krishna',
    artworkKey: 'lotus',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Undoubtedly, O mighty-armed Arjuna, the mind is restless and difficult to restrain; yet through steady practice (abhyasa) and gentle detachment (vairagya), it can indeed be mastered.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'हे महाबाहो! निःसंदेह यह मन अत्यंत चंचल और वश में करने में कठिन है, परंतु निरंतर अभ्यास और वैराग्य के द्वारा इसे निश्चित ही वश में किया जा सकता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Krishna validates Arjuna’s struggle—overthinking is genuinely hard to tame. The cure is never willpower overnight, but patient daily repetition paired with letting go of distractions.',
        practicalApplication: 'When your mind wanders during work or meditation, gently bring it back without frustration. Every calm return strengthens focus.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'श्रीकृष्ण स्वीकार करते हैं कि मन चंचल है। इसे बलपूर्वक नहीं, बल्कि धैर्यपूर्ण दैनिक अभ्यास और अनावश्यक आकर्षणों से दूरी बनाकर साधा जाता है।',
        practicalApplication: 'जब भी ध्यान भटके, खीझने के बजाय कोमलता से मन को वापस वर्तमान कार्य पर ले आएँ।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['peace', 'discipline', 'awareness'],
  },
  // CHAPTER 7
  {
    chapterNumber: 7,
    verseNumber: 7,
    sanskrit: 'मत्तः परतरं नान्यत्किञ्चिदस्ति धनञ्जय।\nमयि सर्वमिदं प्रोतं सूत्रे मणिगणा इव॥',
    transliteration: 'mattaḥ parataraṁ nānyat kiñcid asti dhanañjaya\nmayi sarvam idaṁ protaṁ sūtre maṇi-gaṇā iva',
    speaker: 'Sri Krishna',
    artworkKey: 'cosmos',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'There is nothing higher than Me, O Arjuna. All of creation rests strung upon Me, like luminous pearls woven on a single thread.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'हे धनंजय! मुझसे परे अन्य कुछ भी नहीं है। यह संपूर्ण जगत धागे में पिरोई हुई मणियों के समान मुझमें गुँथा हुआ है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Though life appears fragmented into separate events and people, an invisible thread of unity holds everything together.',
        practicalApplication: 'Take a moment to look at the natural world or people around you with gratitude for the quiet interconnectedness sustaining your day.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'बाहर से अलग दिखने वाला यह सारा संसार एक ही अदृश्य दिव्य सूत्र से जुड़ा है।',
        practicalApplication: 'आज प्रकृति और अपने आसपास के जीवन के प्रति एकत्व और कृतज्ञता का भाव अनुभव करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['devotion', 'awareness'],
  },
  {
    chapterNumber: 7,
    verseNumber: 14,
    sanskrit: 'दैवी ह्येषा गुणमयी मम माया दुरत्यया।\nमामेव ये प्रपद्यन्ते मायामेतां तरन्ति ते॥',
    transliteration: 'daivī hy eṣā guṇa-mayī mama māyā duratyayā\nmām eva ye prapadyante māyām etāṁ taranti te',
    speaker: 'Sri Krishna',
    artworkKey: 'cosmos',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'This divine illusion of Mine, woven of the three qualities of nature, is indeed difficult to cross. Yet those who take refuge in Me with sincere trust pass beyond it.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'मेरी यह त्रिगुणमयी दिव्य माया पार करने में अत्यंत कठिन है, परंतु जो निष्कपट भाव से मेरी शरण में आते हैं, वे इस माया से तर जाते हैं।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Ego alone rarely outsmarts every illusion of modern distraction and status. Humility and inner surrender break spells that pride cannot.',
        practicalApplication: 'Release the need to control every detail of today; act sincerely and trust the larger unfolding.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'केवल अहंकार के बल पर जीवन के भ्रमों से निकलना कठिन है; विनम्रता और श्रद्धा हमें स्पष्टता की ओर ले जाती है।',
        practicalApplication: 'आज हर परिस्थिति को ज़बरदस्ती नियंत्रित करने की जिद छोड़ें और शांत विश्वास रखें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['devotion', 'peace'],
  },
  // CHAPTER 8
  {
    chapterNumber: 8,
    verseNumber: 6,
    sanskrit: 'यं यं वापि स्मरन्भावं त्यजत्यन्ते कलेवरम्।\nतं तमेवैति कौन्तेय सदा तद्भावभावितः॥',
    transliteration: 'yaṁ yaṁ vāpi smaran bhāvaṁ tyajaty ante kalevaram\ntaṁ tam evaiti kaunteya sadā tad-bhāva-bhāvitaḥ',
    speaker: 'Sri Krishna',
    artworkKey: 'cosmos',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Whatever state of being one remembers upon leaving this body, O son of Kunti, to that very state one attains, shaped by constant contemplation throughout life.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'हे कुंतीपुत्र! मनुष्य अंत समय में जिस-जिस भाव का स्मरण करता हुआ शरीर त्यागता है, जीवन भर के अभ्यास के अनुसार उसी भाव को प्राप्त होता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'What you repeatedly feed your attention becomes your character. Our quiet daily thoughts quietly shape our destiny.',
        practicalApplication: 'Audit what fills the first and last 15 minutes of your day—choose gratitude and wisdom over anxious scrolling.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'हम दिन-प्रतिदिन जिन विचारों को पोषित करते हैं, वही हमारा स्वभाव और भविष्य बन जाते हैं।',
        practicalApplication: 'अपने दिन की शुरुआत और अंत शांत चिंतन व कृतज्ञता के साथ करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['awareness', 'discipline'],
  },
  {
    chapterNumber: 8,
    verseNumber: 7,
    sanskrit: 'तस्मात्सर्वेषु कालेषु मामनुस्मर युध्य च।\nमय्यर्पितमनोबुद्धिर्मामेवैष्यस्यसंशयम्॥',
    transliteration: 'tasmāt sarveṣu kāleṣu mām anusmara yudhya ca\nmayy arpita-mano-buddhir mām evaiṣyasy asaṁśayam',
    speaker: 'Sri Krishna',
    artworkKey: 'chariot',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Therefore, at all times remember Me and engage in your duty. With mind and intellect anchored in Me, you shall surely find Me without doubt.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'इसलिए सभी समय मेरा स्मरण करो और अपना कर्तव्य-युद्ध भी करो। मुझमें मन और बुद्धि अर्पित करके तुम निःसंदेह मुझे ही प्राप्त करोगे।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Spirituality and active courage belong together: keep your heart anchored in peace while stepping bravely into life’s arena.',
        practicalApplication: 'Before tackling a challenging conversation or task today, pause for two calm breaths to center your intention, then act boldly.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'अध्यात्म और कर्म साथ-साथ चलते हैं—हृदय में शांति का स्मरण रखें और जीवन की चुनौतियों का साहस से सामना करें।',
        practicalApplication: 'आज किसी कठिन कार्य को शुरू करने से पहले दो क्षण रुककर मन को स्थिर करें और फिर पूरे उत्साह से जुट जाएँ।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['karma', 'devotion', 'discipline'],
  },
  // CHAPTER 9
  {
    chapterNumber: 9,
    verseNumber: 22,
    sanskrit: 'अनन्याश्चिन्तयन्तो मां ये जनाः पर्युपासते।\nतेषां नित्याभियुक्तानां योगक्षेमं वहाम्यहम्॥',
    transliteration: 'ananyāś cintayanto māṁ ye janāḥ paryupāsate\nteṣāṁ nityābhiyuktānāṁ yoga-kṣemaṁ vahāmy aham',
    speaker: 'Sri Krishna',
    artworkKey: 'flute',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'To those who are steadfastly devoted and meditate on Me with undivided heart, I personally carry the burden of providing what they need and preserving what they have.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'जो अनन्य प्रेमी भक्त निरंतर मेरा चिंतन करते हुए मेरी उपासना करते हैं, उन नित्य-युक्त जनों का योगक्षेम मैं स्वयं वहन करता हूँ।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'One of the most reassuring promises in the Gita: when you align your life with truth and sincerity, you do not walk alone.',
        practicalApplication: 'Write down one worry about the future and consciously hand over the anxious part while focusing on the honest step in front of you.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'यह गीता के सबसे आश्वस्त करने वाले श्लोकों में से एक है: जब हम निष्ठा और सत्य के पथ पर चलते हैं, तो हम कभी अकेले नहीं होते।',
        practicalApplication: 'भविष्य की किसी एक व्यर्थ चिंता को आज कागज़ पर लिखकर मन से मुक्त करें और केवल आज के सार्थक कर्म पर ध्यान दें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['devotion', 'peace'],
  },
  {
    chapterNumber: 9,
    verseNumber: 26,
    sanskrit: 'पत्रं पुष्पं फलं तोयं यो मे भक्त्या प्रयच्छति।\nतदहं भक्त्युपहृतमश्नामि प्रयतात्मनः॥',
    transliteration: 'patraṁ puṣpaṁ phalaṁ toyaṁ yo me bhaktyā prayacchati\ntad ahaṁ bhakty-upahṛtam aśnāmi prayatātmanaḥ',
    speaker: 'Sri Krishna',
    artworkKey: 'flute',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Whoever offers Me with love a leaf, a flower, a fruit, or even water—that offering of a pure, devoted heart I gladly accept.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'जो कोई भक्त प्रेमपूर्वक मुझे एक पत्ता, फूल, फल या जल भी अर्पण करता है, उस शुद्ध चित्त भक्त का वह प्रेमपूर्ण उपहार मैं सहर्ष स्वीकार करता हूँ।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Sincerity outweighs spectacle. What makes any gift, prayer, or gesture sacred is the warmth and purity of the heart behind it.',
        practicalApplication: 'Offer a small, sincere gesture of kindness today—a heartfelt message, listening closely, or helping without expecting recognition.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'दिखावे से बड़ा भाव होता है। चाहे भेंट कितनी भी छोटी क्यों न हो, यदि उसमें प्रेम और सच्चाई है तो वही सबसे मूल्यवान है।',
        practicalApplication: 'आज किसी अपने या ज़रूरतमंद के लिए बिना किसी दिखावे के एक छोटा-सा प्रेमपूर्ण कार्य करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['devotion', 'relationships'],
  },
  // CHAPTER 10
  {
    chapterNumber: 10,
    verseNumber: 20,
    sanskrit: 'अहमात्मा गुडाकेश सर्वभूताशयस्थितः।\nअहमादिश्च मध्यं च भूतानामन्त एव च॥',
    transliteration: 'aham ātmā guḍākeśa sarva-bhūtāśaya-sthitaḥ\naham ādiś ca madhyaṁ ca bhūtānām anta eva ca',
    speaker: 'Sri Krishna',
    artworkKey: 'cosmos',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'O Arjuna, I am the Self seated in the hearts of all beings. I am the beginning, the middle, and also the end of all creation.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'हे अर्जुन! मैं समस्त प्राणियों के हृदय में स्थित आत्मा हूँ। मैं ही समस्त भूतों का आदि, मध्य और अंत भी हूँ।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'The sacred is not distant or unreachable—it resides quietly inside every human heart, waiting to be recognized in stillness and empathy.',
        practicalApplication: 'In a difficult interaction today, remember that the same silent awareness lives in the other person too.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'परमात्मा कहीं दूर नहीं, बल्कि प्रत्येक प्राणी के हृदय में ही विराजमान है।',
        practicalApplication: 'आज किसी से मतभेद होने पर भी उसके भीतर विद्यमान दिव्य चेतना का सम्मान करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['devotion', 'awareness', 'relationships'],
  },
  {
    chapterNumber: 10,
    verseNumber: 41,
    sanskrit: 'यद्यद्विभूतिमत्सत्त्वं श्रीमदूर्जितमेव वा।\nतत्तदेवावगच्छ त्वं मम तेजोंऽशसम्भवम्॥',
    transliteration: 'yad yad vibhūtimat sattvaṁ śrīmad ūrjitam eva vā\ntat tad evāvagaccha tvaṁ mama tejo-’ṁśa-sambhavam',
    speaker: 'Sri Krishna',
    artworkKey: 'cosmos',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Know that whatever is glorious, radiant, beautiful, or full of vitality springs from just a spark of My splendor.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'जो-जो भी ऐश्वर्ययुक्त, सुंदर, कांतियुक्त और शक्तिसंपन्न वस्तु है, उन सबको तुम मेरे ही तेज के एक अंश से उत्पन्न जानो।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Beauty, art, music, sunlight, and human excellence can all become reminders of wonder rather than triggers for envy.',
        practicalApplication: 'Pause once today to genuinely admire someone else’s talent or a moment of beauty around you without comparison.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'सृष्टि का हर सौंदर्य और उत्कृष्टता ईर्ष्या का नहीं, बल्कि विस्मय और कृतज्ञता का कारण है।',
        practicalApplication: 'आज किसी की प्रतिभा या प्रकृति के सौंदर्य की खुले मन से सराहना करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['devotion', 'awareness'],
  },
  // CHAPTER 11
  {
    chapterNumber: 11,
    verseNumber: 55,
    sanskrit: 'मत्कर्मकृन्मत्परमो मद्भक्तः सङ्गवर्जितः।\nनिर्वैरः सर्वभूतेषु यः स मामेति पाण्डव॥',
    transliteration: 'mat-karma-kṛn mat-paramo mad-bhaktaḥ saṅga-varjitaḥ\nnirvairaḥ sarva-bhūteṣu yaḥ sa mām eti pāṇḍava',
    speaker: 'Sri Krishna',
    artworkKey: 'cosmos',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'One who acts in harmony with the highest good, devoted and free from selfish clinging, and harbors no enmity toward any living being—such a person comes to Me, O Pandava.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'हे पांडव! जो मेरे लिए कर्म करने वाला, आसक्ति से रहित, अनन्य भक्त और समस्त प्राणियों के प्रति वैरभाव से मुक्त है, वही मुझे प्राप्त करता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Often called the essence of the entire Gita in one verse: purposeful work, inner devotion, non-attachment, and zero hatred toward any creature.',
        practicalApplication: 'Notice if you are carrying a grudge today. Choose to lay down bitterness—not to excuse wrong, but to free your own heart.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'यह श्लोक संपूर्ण गीता का सार है: सार्थक कर्म, भक्ति, अनासक्ति और सभी जीवों के प्रति निर्वैर भाव।',
        practicalApplication: 'यदि मन में किसी के प्रति पुरानी कड़वाहट है, तो आज उसे छोड़कर अपने हृदय को हल्का करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['devotion', 'relationships', 'peace'],
  },
  // CHAPTER 12
  {
    chapterNumber: 12,
    verseNumber: 13,
    sanskrit: 'अद्वेष्टा सर्वभूतानां मैत्रः करुण एव च।\nनिर्ममो निरहङ्कारः समदुःखसुखः क्षमी॥',
    transliteration: 'adveṣṭā sarva-bhūtānāṁ maitraḥ karuṇa eva ca\nnirmamo nirahaṅkāraḥ sama-duḥkha-sukhaḥ kṣamī',
    speaker: 'Sri Krishna',
    artworkKey: 'lamp',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'One who bears no ill-will toward any being, who is friendly and compassionate, free from possessiveness and ego, steady in sorrow and joy, and ever forgiving—is deeply dear to Me.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'जो किसी भी प्राणी से द्वेष नहीं करता, सबका मित्र और करुणामय है, ममता व अहंकार से रहित है, सुख-दुःख में सम और क्षमाशील है—वह मुझे अत्यंत प्रिय है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'True spirituality shows up in how gently you treat people: friendliness, compassion, humility, emotional steadiness, and forgiveness.',
        practicalApplication: 'Practice forgiving one minor slight or mistake today instead of replaying it in your head.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'सच्ची भक्ति और अध्यात्म हमारे व्यवहार में दिखता है—मैत्री, करुणा, विनम्रता और क्षमाशीलता।',
        practicalApplication: 'आज किसी की छोटी-सी भूल को सहज भाव से क्षमा करके आगे बढ़ें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['relationships', 'devotion', 'peace'],
  },
  {
    chapterNumber: 12,
    verseNumber: 15,
    sanskrit: 'यस्मान्नोद्विजते लोको लोकान्नोद्विजते च यः।\nहर्षामर्षभयोद्वेगैर्मुक्तो यः स च मे प्रियः॥',
    transliteration: 'yasmān nodvijate loko lokān nodvijate ca yaḥ\nharṣāmarṣa-bhayodvegair mukto yaḥ sa ca me priyaḥ',
    speaker: 'Sri Krishna',
    artworkKey: 'lamp',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'One by whom the world is not agitated, and who is not agitated by the world—free from elation, envy, fear, and anxiety—that person is truly dear to Me.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'जिससे कोई भी प्राणी उद्विग्न नहीं होता और जो स्वयं भी संसार से उद्विग्न नहीं होता, तथा हर्ष, अमर्ष, भय और उद्वेग से मुक्त है—वह मुझे प्रिय है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Peace works both ways: we refuse to spread needless drama into others’ lives, and we guard our own serenity from being hijacked by noise.',
        practicalApplication: 'Be a calming presence in one conversation today—listen fully and lower the emotional temperature.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'शांति का दोहरा नियम है: न दूसरों को व्यर्थ अशांत करना, और न बाहरी शोर से स्वयं अशांत होना।',
        practicalApplication: 'आज किसी तनावपूर्ण बातचीत में शांत और संयमित उपस्थिती बनकर वातावरण को सहज बनाएँ।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['peace', 'relationships'],
  },
  // CHAPTER 13
  {
    chapterNumber: 13,
    verseNumber: 8,
    sanskrit: 'अमानित्वमदम्भित्वमहिंसा क्षान्तिरार्जवम्।\nआचार्योपासनं शौचं स्थैर्यमात्मविनिग्रहः॥',
    transliteration: 'amānitvam adambhitvam ahiṁsā kṣāntir ārjavam\nācāryopāsanaṁ śaucaṁ sthairyam ātma-vinigrahaḥ',
    speaker: 'Sri Krishna',
    artworkKey: 'lotus',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Humility, absence of pretension, non-harming, patience, straightforwardness, respect for teachers, purity, steadiness, and self-restraint—these are declared to be true knowledge.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'विनम्रता, पाखंड का अभाव, अहिंसा, सहनशीलता, सरलता, गुरु के प्रति सम्मान, पवित्रता, स्थिरता और आत्मसंयम—यही सच्चे ज्ञान के लक्षण हैं।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Notice that Krishna defines knowledge not as trivia or cleverness, but as character: humility, honesty, kindness, and self-mastery.',
        practicalApplication: 'Choose one quality from this verse—such as straightforwardness or patience—and practice it intentionally all day.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'गीता में ज्ञान का अर्थ केवल पुस्तकीय जानकारी नहीं, बल्कि विनम्रता, सरलता, अहिंसा और आत्मसंयम जैसे सद्गुण हैं।',
        practicalApplication: 'आज इस श्लोक से एक गुण—जैसे सरलता या धैर्य—चुनें और दिन भर उसका पालन करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['awareness', 'discipline', 'relationships'],
  },
  // CHAPTER 14
  {
    chapterNumber: 14,
    verseNumber: 22,
    sanskrit: 'प्रकाशं च प्रवृत्तिं च मोहमेव च पाण्डव।\nन द्वेष्टि सम्प्रवृत्तानि न निवृत्तानि काङ्क्षति॥',
    transliteration: 'prakāśaṁ ca pravṛttiṁ ca moham eva ca pāṇḍava\nna dveṣṭi sampravṛttāni na nivṛttāni kāṅkṣati',
    speaker: 'Sri Krishna',
    artworkKey: 'cosmos',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'O Pandava, one who neither resents clarity, restless activity, nor dullness when they arise, nor clings to them when they depart, rises beyond the pull of shifting moods.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'हे पांडव! जो प्रकाश (सत्त्व), प्रवृत्ति (रजस्) और मोह (तमस्) के उपस्थित होने पर उनसे द्वेष नहीं करता और उनके जाने पर उनकी लालसा नहीं करता, वही गुणातीत है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Energy levels fluctuate naturally—some hours bring bright focus, others bring restlessness or fatigue. Observing these moods calmly without fighting them gives you freedom.',
        practicalApplication: 'When you notice sluggishness or restlessness today, label it gently (“low energy passing through”) and respond wisely instead of panicking.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'दिन भर में ऊर्जा और मनोदशा बदलती रहती है। अपनी अवस्था को शांत साक्षी भाव से देखने से मन का संतुलन बना रहता है।',
        practicalApplication: 'थकान या बेचैनी महसूस होने पर स्वयं से लड़ने के बजाय शांत भाव से उसे स्वीकारें और उचित विश्राम या दिशा दें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['awareness', 'peace'],
  },
  // CHAPTER 15
  {
    chapterNumber: 15,
    verseNumber: 15,
    sanskrit: 'सर्वस्य चाहं हृदि सन्निविष्टो मत्तः स्मृतिर्ज्ञानमपोहनं च।\nवेदैश्च सर्वैरहमेव वेद्यो वेदान्तकृद्वेदविदेव चाहम्॥',
    transliteration: 'sarvasya cāhaṁ hṛdi sanniviṣṭo mattaḥ smṛtir jñānam apohanaṁ ca\nvedaiś ca sarvair aham eva vedyo vedānta-kṛd veda-vid eva cāham',
    speaker: 'Sri Krishna',
    artworkKey: 'flute',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'I am seated in the hearts of all beings. From Me arise memory, understanding, and the letting go of doubt; I am the ultimate truth sought by all wisdom.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'मैं ही सभी प्राणियों के हृदय में अंतर्यामी रूप से स्थित हूँ। मुझसे ही स्मृति, ज्ञान और संदेह का निवारण होता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Deep intuition and clarity are never alien to you—they emerge when the noisy surface of the mind grows quiet enough to listen inward.',
        practicalApplication: 'Before seeking ten outside opinions on a personal choice today, spend five silent minutes listening to your own clearest intuition.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'विवेक और अंतर्दृष्टि हमारे भीतर ही विद्यमान है; जब मन का कोलाहल शांत होता है, तब सही दिशा स्वतः स्पष्ट हो जाती है।',
        practicalApplication: 'आज किसी दुविधा में दस लोगों से पूछने से पहले पाँच मिनट शांत बैठकर अपने अंतर्मन की आवाज़ सुनें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['awareness', 'devotion'],
  },
  // CHAPTER 16
  {
    chapterNumber: 16,
    verseNumber: 3,
    sanskrit: 'तेजः क्षमा धृतिः शौचमद्रोहो नातिमानिता।\nभवन्ति सम्पदं दैवीमभिजातस्य भारत॥',
    transliteration: 'tejaḥ kṣamā dhṛtiḥ śaucam adroho nātimānitā\nbhavanti sampadaṁ daivīm abhijātasya bhārata',
    speaker: 'Sri Krishna',
    artworkKey: 'lamp',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Vigor, forgiveness, fortitude, cleanliness of heart, freedom from malice, and absence of excessive pride—these belong to one who nurtures divine qualities, O Arjuna.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'तेज, क्षमा, धैर्य, पवित्रता, किसी से द्रोह न करना और अहंकार का अभाव—ये दैवी संपदा से युक्त व्यक्ति के गुण हैं।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Real strength combines radiant vitality (tejas) with gentleness (kshama) and steadiness (dhriti)—courageous yet humble.',
        practicalApplication: 'Stand firm on your values today without arrogance, pairing quiet confidence with grace.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'सच्ची शक्ति में तेजस्विता के साथ क्षमा, धैर्य और विनम्रता का सुंदर संतुलन होता है।',
        practicalApplication: 'आज अपने सिद्धांतों पर दृढ़ रहें, पर व्यवहार में कोमलता और विनम्रता बनाए रखें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['discipline', 'relationships'],
  },
  {
    chapterNumber: 16,
    verseNumber: 21,
    sanskrit: 'त्रिविधं नरकस्येदं द्वारं नाशनमात्मनः।\nकामः क्रोधस्तथा लोभस्तस्मादेतत्त्रयं त्यजेत्॥',
    transliteration: 'tri-vidhaṁ narakasyedaṁ dvāraṁ nāśanam ātmanaḥ\nkāmaḥ krodhas tathā lobhas tasmād etat trayaṁ tyajet',
    speaker: 'Sri Krishna',
    artworkKey: 'lamp',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'There are three gates to self-destruction and inner torment: unchecked craving, anger, and greed. Therefore, one should consciously let go of these three.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'काम, क्रोध और लोभ—ये तीन आत्मा का नाश करने वाले नरक के द्वार हैं। इसलिए इन तीनों का त्याग कर देना चाहिए।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Inner misery is rarely caused by fate alone—it usually walks through one of three doors: compulsive craving, hot anger, or endless greed.',
        practicalApplication: 'Notice which of the three tends to pull you off balance most often, and practice catching it in the first ten seconds.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'मन की अधिकांश पीड़ा अनियंत्रित लालसा, क्रोध और लोभ से जन्म लेती है। इन पर सचेत नियंत्रण ही शांति की कुंजी है।',
        practicalApplication: 'आज क्रोध या लोभ का भाव उठते ही तुरंत प्रतिक्रिया न दें—दस सेकंड का विराम लें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['awareness', 'discipline', 'peace'],
  },
  // CHAPTER 17
  {
    chapterNumber: 17,
    verseNumber: 3,
    sanskrit: 'सत्त्वानुरूपा सर्वस्य श्रद्धा भवति भारत।\nश्रद्धामयोऽयं पुरुषो यो यच्छ्रद्धः स एव सः॥',
    transliteration: 'sattvānurūpā sarvasya śraddhā bhavati bhārata\nśraddhā-mayo ’yaṁ puruṣo yo yac-chraddhaḥ sa eva saḥ',
    speaker: 'Sri Krishna',
    artworkKey: 'lotus',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Each person’s faith reflects their inner nature, O Arjuna. A human being is made of their deepest convictions; whatever you truly place your faith in, that you become.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'हे भारत! प्रत्येक मनुष्य की श्रद्धा उसके अंतःकरण के अनुरूप होती है। यह मनुष्य श्रद्धामय है; जिसकी जैसी श्रद्धा होती है, वह स्वयं वैसा ही बन जाता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Shraddha is deeper than belief—it is what you silently trust and invest your life in. Elevate what you value, and your entire life rises to meet it.',
        practicalApplication: 'Reflect on what values guide your decisions when nobody is watching, and align one choice today with your highest aspiration.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'हमारी गहरी आस्था और मूल्य ही हमारे व्यक्तित्व का निर्माण करते हैं। जैसा हमारा विश्वास होता है, वैसा ही हमारा जीवन आकार लेता है।',
        practicalApplication: 'आज अपने सबसे उच्च मूल्य के अनुरूप एक स्पष्ट और साहसी निर्णय लें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['awareness', 'devotion', 'karma'],
  },
  {
    chapterNumber: 17,
    verseNumber: 15,
    sanskrit: 'अनुद्वेगकरं वाक्यं सत्यं प्रियहितं च यत्।\nस्वाध्यायाभ्यसनं चैव वाङ्मयं तप उच्यते॥',
    transliteration: 'anudvega-karaṁ vākyaṁ satyaṁ priya-hitaṁ ca yat\nsvādhyāyābhyasanaṁ caiva vāṅ-mayaṁ tapa ucyate',
    speaker: 'Sri Krishna',
    artworkKey: 'lotus',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Words that cause no distress, that are truthful, gentle, and beneficial—along with regular study of wisdom—this is called the discipline of speech.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'जो वाणी किसी को उद्विग्न न करे, सत्य, प्रिय और हितकारी हो, तथा स्वाध्याय का अभ्यास—इसे ही वाणी का तप कहा गया है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Before speaking or texting, the Gita offers a four-part filter: Is it calm? Is it true? Is it kind? Is it genuinely helpful?',
        practicalApplication: 'Use Krishna’s fourfold speech filter on one important message or conversation today.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'बोलने से पहले चार कसौटियाँ जाँचें: क्या मेरी बात शांत, सत्य, मधुर और हितकारी है? यही वाणी का सबसे सुंदर अनुशासन है।',
        practicalApplication: 'आज किसी महत्वपूर्ण संवाद या संदेश में कटुता के बजाय सत्य और सौम्यता का चुनाव करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['relationships', 'discipline'],
  },
  // CHAPTER 18
  {
    chapterNumber: 18,
    verseNumber: 45,
    sanskrit: 'स्वे स्वे कर्मण्यभिरतः संसिद्धिं लभते नरः।\nस्वकर्मनिरतः सिद्धिं यथा विन्दति तच्छृणु॥',
    transliteration: 'sve sve karmaṇy abhirataḥ saṁsiddhiṁ labhate naraḥ\nsva-karma-nirataḥ siddhiṁ yathā vindati tac chṛṇu',
    speaker: 'Sri Krishna',
    artworkKey: 'chariot',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'By being wholeheartedly devoted to one’s own natural work and calling, a person attains fulfillment and excellence.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'अपने-अपने स्वाभाविक कर्म में तत्परता से लगा हुआ मनुष्य परम सिद्धि और पूर्णता को प्राप्त करता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Fulfillment is not reserved for a single prestigious profession. Any honest craft practiced with devotion and care becomes a path to mastery.',
        practicalApplication: 'Bring renewed craftsmanship and care to your daily work today, treating even ordinary tasks as worthy of excellence.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'पूर्णता किसी विशेष पद से नहीं, बल्कि अपने स्वाभाविक कर्म को समर्पण और कुशलता से करने से मिलती है।',
        practicalApplication: 'आज अपने नियमित कार्य को बोझ नहीं, बल्कि अपनी साधना मानकर पूरे मन से करें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['karma', 'discipline'],
  },
  {
    chapterNumber: 18,
    verseNumber: 61,
    sanskrit: 'ईश्वरः सर्वभूतानां हृद्देशेऽर्जुन तिष्ठति।\nभ्रामयन्सर्वभूतानि यन्त्रारूढानि मायया॥',
    transliteration: 'īśvaraḥ sarva-bhūtānāṁ hṛd-deśe ’rjuna tiṣṭhati\nbhrāmayan sarva-bhūtāni yantrārūḍhāni māyayā',
    speaker: 'Sri Krishna',
    artworkKey: 'flute',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'The Supreme dwells in the region of the heart of all beings, O Arjuna, guiding all creatures as they move through the turning wheel of nature.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'हे अर्जुन! ईश्वर समस्त प्राणियों के हृदय देश में निवास करता है और अपनी माया से सबको संचालित करता है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'Recognizing a quiet guiding presence within the heart softens ego-driven anxiety and restores inner trust.',
        practicalApplication: 'Place a hand over your breath for thirty seconds today and let go of the illusion that you must shoulder the entire universe alone.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'यह अनुभूति कि परम शक्ति हमारे हृदय में ही स्थित है, अकेलेपन और अत्यधिक चिंता को शांत कर देती है।',
        practicalApplication: 'आज कुछ क्षण शांत बैठकर यह अनुभव करें कि आप अकेले नहीं हैं—भीतर एक स्थिर सहारा सदैव उपस्थित है।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['devotion', 'peace'],
  },
  {
    chapterNumber: 18,
    verseNumber: 66,
    sanskrit: 'सर्वधर्मान्परित्यज्य मामेकं शरणं व्रज।\nअहं त्वां सर्वपापेभ्यो मोक्षयिष्यामि मा शुचः॥',
    transliteration: 'sarva-dharmān parityajya mām ekaṁ śaraṇaṁ vraja\nahaṁ tvāṁ sarva-pāpebhyo mokṣayiṣyāmi mā śucaḥ',
    speaker: 'Sri Krishna',
    artworkKey: 'flute',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Letting go of every anxious attachment to rigid burdens, take refuge in Me alone. I shall free you from all sorrow and guilt—do not grieve.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'समस्त चिंताओं और बंधनों को छोड़कर केवल मेरी शरण में आ जाओ। मैं तुम्हें समस्त पापों और संताप से मुक्त कर दूँगा—शोक मत करो।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: '“Mā śucaḥ — Do not grieve.” Krishna’s crowning assurance invites us to release paralyzing guilt over the past and step forward in serene trust.',
        practicalApplication: 'Let go of one old regret that no longer serves you. Take the lesson, release the shame, and move ahead with a lighter heart.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: '“मा शुचः — शोक मत करो।” श्रीकृष्ण का यह अंतिम आश्वासन हमें अतीत के अपराधबोध से मुक्त होकर विश्वास के साथ आगे बढ़ने की प्रेरणा देता है।',
        practicalApplication: 'अतीत की किसी पुरानी गलती से सीख लेकर आज उसका बोझ मन से उतार दें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['devotion', 'peace', 'awareness'],
  },
  {
    chapterNumber: 18,
    verseNumber: 78,
    sanskrit: 'यत्र योगेश्वरः कृष्णो यत्र पार्थो धनुर्धरः।\nतत्र श्रीर्विजयो भूतिर्ध्रुवा नीतिर्मतिर्मम॥',
    transliteration: 'yatra yogeśvaraḥ kṛṣṇo yatra pārtho dhanur-dharaḥ\ntatra śrīr vijayo bhūtir dhruvā nītir matir mama',
    speaker: 'Sanjaya',
    artworkKey: 'chariot',
    sourceAttribution: 'Bhagavad Gita Classical Recension (Public Domain)',
    translations: [
      {
        language: 'en',
        translator: 'GitaScroll Clear English',
        text: 'Wherever there is Krishna, the Lord of Wisdom, and wherever there is Arjuna, the ready archer of dedicated action—there surely dwell prosperity, victory, grace, and enduring righteousness.',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
      {
        language: 'hi',
        translator: 'गीता भावार्थ (हिंदी)',
        text: 'जहाँ योगेश्वर श्रीकृष्ण (विवेक और मार्गदर्शन) हैं और जहाँ धनुर्धर अर्जुन (तत्पर कर्म) हैं, वहीं श्री, विजय, ऐश्वर्य और अटल नीति सुनिश्चित है।',
        license: 'CC0 / Public Domain',
        isDefault: true,
      },
    ],
    explanations: [
      {
        language: 'en',
        meaning: 'The final verse of the Bhagavad Gita unites vision (Krishna) with courageous execution (Arjuna). Wisdom without action stays abstract; action without wisdom loses direction. Together, they flourish.',
        practicalApplication: 'Pair one quiet insight you gained today with one concrete, courageous step in the real world.',
        commentarySource: 'GitaScroll Editorial Synthesis',
      },
      {
        language: 'hi',
        meaning: 'गीता का अंतिम श्लोक विवेक (कृष्ण) और कर्मठता (अर्जुन) के संगम का संदेश देता है। जब सही दृष्टि और निरंतर प्रयास मिलते हैं, तब सफलता निश्चित होती है।',
        practicalApplication: 'आज सीखी गई किसी एक बात को केवल सोचने तक सीमित न रखकर व्यवहार में अवश्य उतारें।',
        commentarySource: 'गीतास्क्रॉल भाष्य',
      },
    ],
    topics: ['karma', 'discipline', 'devotion'],
  },
];

export interface SeedJourney {
  slug: string;
  titleEnglish: string;
  titleHindi: string;
  descriptionEnglish: string;
  descriptionHindi: string;
  durationDays: number;
  isPremium: boolean;
  steps: JourneyStepData[];
}

export const SEED_JOURNEYS: SeedJourney[] = [
  {
    slug: 'karma-yoga-7',
    titleEnglish: '7 Days of Karma Yoga',
    titleHindi: 'कर्मयोग के 7 दिन',
    descriptionEnglish: 'Transform everyday work, ambition, and career anxiety into calm, purposeful mastery.',
    descriptionHindi: 'दैनिक कार्य और करियर के तनाव को शांत, उद्देश्यपूर्ण उत्कृष्टता में बदलें।',
    durationDays: 7,
    isPremium: false,
    steps: [
      {
        day: 1,
        titleEnglish: 'Right to Effort, Not Anxiety',
        titleHindi: 'कर्म पर अधिकार, चिंता से मुक्ति',
        chapterNumber: 2,
        verseNumber: 47,
        reflectionEnglish: 'Separate what you control (effort, integrity, focus) from what you cannot guarantee.',
        reflectionHindi: 'अपनी पूरी निष्ठा कर्म पर लगाएँ और परिणाम की व्याकुलता छोड़ दें।',
        practiceEnglish: 'Complete one focused 45-minute work block without checking outcomes or messages.',
        practiceHindi: 'बिना किसी व्यवधान के 45 मिनट अपने प्रमुख कार्य में एकाग्रता से लगाएँ।',
      },
      {
        day: 2,
        titleEnglish: 'Equanimity in Wins and Setbacks',
        titleHindi: 'सफलता और असफलता में समभाव',
        chapterNumber: 2,
        verseNumber: 48,
        reflectionEnglish: 'Samatvam keeps you grounded whether the day brings applause or criticism.',
        reflectionHindi: 'समत्व योग हमें प्रशंसा और आलोचना दोनों में संतुलित रखता है।',
        practiceEnglish: 'Write down one win and one setback neutrally without attaching identity to either.',
        practiceHindi: 'आज की किसी उपलब्धि या चुनौती को शांत साक्षी भाव से देखें।',
      },
      {
        day: 3,
        titleEnglish: 'Steadfast Action Without Clinging',
        titleHindi: 'अनासक्त कर्तव्य-पालन',
        chapterNumber: 3,
        verseNumber: 19,
        reflectionEnglish: 'Sincere duty done cleanly brings deeper peace than chasing validation.',
        reflectionHindi: 'सच्चे भाव से किया गया कर्तव्य बाहरी प्रशंसा से अधिक संतोष देता है।',
        practiceEnglish: 'Finish one overdue task today quietly and thoroughly.',
        practiceHindi: 'किसी लंबित कार्य को आज पूरी ईमानदारी से समाप्त करें।',
      },
      {
        day: 4,
        titleEnglish: 'Leading by Quiet Example',
        titleHindi: 'आचरण से नेतृत्व',
        chapterNumber: 3,
        verseNumber: 21,
        reflectionEnglish: 'Your integrity sets the unspoken culture around you.',
        reflectionHindi: 'हमारा व्यवहार ही दूसरों के लिए सबसे बड़ा आदर्श बनता है।',
        practiceEnglish: 'Demonstrate patience and clarity in one team or family moment.',
        practiceHindi: 'अपने व्यवहार में आज धैर्य और स्पष्टता का उदाहरण प्रस्तुत करें।',
      },
      {
        day: 5,
        titleEnglish: 'Honoring Your Authentic Calling',
        titleHindi: 'स्वधर्म की पहचान',
        chapterNumber: 3,
        verseNumber: 35,
        reflectionEnglish: 'Walking your own path imperfectly beats borrowing someone else’s script.',
        reflectionHindi: 'दूसरों की नकल से बेहतर है अपने स्वाभाविक मार्ग पर आगे बढ़ना।',
        practiceEnglish: 'List three strengths that feel natural to you and use one today.',
        practiceHindi: 'अपनी तीन स्वाभाविक क्षमताओं को लिखें और आज उनमें से एक का उपयोग करें।',
      },
      {
        day: 6,
        titleEnglish: 'Lotus Leaf in a Busy World',
        titleHindi: 'कमल के पत्ते जैसा जीवन',
        chapterNumber: 5,
        verseNumber: 10,
        reflectionEnglish: 'Engage fully with work without letting stress soak into your peace.',
        reflectionHindi: 'सक्रिय कर्म करते हुए भी मन को तनाव से अलिप्त रखें।',
        practiceEnglish: 'Create a 2-minute closing ritual at the end of your workday.',
        practiceHindi: 'काम समाप्त होने पर 2 मिनट शांत बैठकर मन को कार्य-तनाव से मुक्त करें।',
      },
      {
        day: 7,
        titleEnglish: 'Vision Meets Execution',
        titleHindi: 'विवेक और कर्म का संगम',
        chapterNumber: 18,
        verseNumber: 78,
        reflectionEnglish: 'When clear wisdom meets courageous action, lasting fulfillment follows.',
        reflectionHindi: 'जहाँ स्पष्ट विवेक और तत्पर कर्म मिलते हैं, वहाँ सफलता निश्चित होती है।',
        practiceEnglish: 'Commit to one meaningful weekly habit rooted in Karma Yoga.',
        practiceHindi: 'कर्मयोग पर आधारित एक साप्ताहिक संकल्प निर्धारित करें।',
      },
    ],
  },
  {
    slug: 'inner-peace-7',
    titleEnglish: '7 Days of Inner Peace',
    titleHindi: 'आंतरिक शांति के 7 दिन',
    descriptionEnglish: 'Quiet overthinking, dissolve daily anxiety, and build ocean-like emotional steadiness.',
    descriptionHindi: 'अतिचिंतन और बेचैनी को शांत कर समुद्र जैसी मानसिक स्थिरता विकसित करें।',
    durationDays: 7,
    isPremium: false,
    steps: [
      { day: 1, titleEnglish: 'Honoring the Moment of Pause', titleHindi: 'ठहराव का महत्व', chapterNumber: 1, verseNumber: 47, reflectionEnglish: 'Peace begins when we stop running from how we feel.', reflectionHindi: 'अपनी भावनाओं को शांत स्वीकार करना ही शांति की शुरुआत है।', practiceEnglish: 'Take five slow breaths before opening messages this morning.', practiceHindi: 'दिन शुरू करने से पहले पाँच गहरी शांत साँसें लें।' },
      { day: 2, titleEnglish: 'Seasons Come and Go', titleHindi: 'सुख-दुःख की अनित्यता', chapterNumber: 2, verseNumber: 14, reflectionEnglish: 'No storm lasts forever when observed with patience.', reflectionHindi: 'कोई भी कठिन परिस्थिति स्थायी नहीं होती।', practiceEnglish: 'Name one stress as temporary and soften your shoulders.', practiceHindi: 'किसी चिंता को अस्थायी मानकर मन को हल्का करें।' },
      { day: 3, titleEnglish: 'The Stillness of the Ocean', titleHindi: 'समुद्र जैसी स्थिरता', chapterNumber: 2, verseNumber: 70, reflectionEnglish: 'Let impulses pass without disturbing your inner depth.', reflectionHindi: 'इच्छाओं के आने-जाने पर भी भीतर की शांति अडिग रहे।', practiceEnglish: 'Spend 10 minutes free from feeds and notifications.', practiceHindi: 'आज 10 मिनट सभी स्क्रीन और सूचनाओं से दूर रहें।' },
      { day: 4, titleEnglish: 'Taming the Restless Mind', titleHindi: 'चंचल मन का अभ्यास', chapterNumber: 6, verseNumber: 35, reflectionEnglish: 'Gentle repetition calms what force cannot.', reflectionHindi: 'अभ्यास और वैराग्य से चंचल मन शांत होता है।', practiceEnglish: 'Practice 5 minutes of breath awareness.', practiceHindi: '5 मिनट श्वास पर ध्यान केंद्रित करने का अभ्यास करें।' },
      { day: 5, titleEnglish: 'Unagitated by the World', titleHindi: 'उद्वेग से मुक्ति', chapterNumber: 12, verseNumber: 15, reflectionEnglish: 'Protect your serenity and bring calm to others.', reflectionHindi: 'न दूसरों को अशांत करें और न स्वयं अशांत हों।', practiceEnglish: 'Respond slowly and gently to one stressful situation.', practiceHindi: 'आज किसी तनावपूर्ण क्षण में धीमे और शांत स्वर में उत्तर दें।' },
      { day: 6, titleEnglish: 'Witnessing Shifting Moods', titleHindi: 'मनोदशा का साक्षी भाव', chapterNumber: 14, verseNumber: 22, reflectionEnglish: 'You are the sky, not the passing clouds of mood.', reflectionHindi: 'मन की अवस्थाएँ बदलती रहती हैं, उन्हें साक्षी भाव से देखें।', practiceEnglish: 'Journal three lines about what you noticed without judging it.', practiceHindi: 'बिना किसी निर्णय के आज के तीन अनुभव डायरी में लिखें।' },
      { day: 7, titleEnglish: 'Resting in Fearless Trust', titleHindi: 'निर्भय समर्पण', chapterNumber: 18, verseNumber: 66, reflectionEnglish: 'Release old regrets and step forward unburdened.', reflectionHindi: 'अतीत के शोक को छोड़कर विश्वास के साथ आगे बढ़ें।', practiceEnglish: 'Write down one worry you choose to release tonight.', practiceHindi: 'आज रात किसी एक पुरानी चिंता को मन से विदा करें।' },
    ],
  },
  {
    slug: 'self-discipline-7',
    titleEnglish: '7 Days of Self-Discipline',
    titleHindi: 'आत्म-अनुशासन के 7 दिन',
    descriptionEnglish: 'Build steady focus, balanced routines, and resilient inner strength through Gita psychology.',
    descriptionHindi: 'संतुलित दिनचर्या, एकाग्रता और दृढ़ संकल्प का निर्माण करें।',
    durationDays: 7,
    isPremium: false,
    steps: [
      { day: 1, titleEnglish: 'Be Your Own Best Friend', titleHindi: 'स्वयं का मित्र बनें', chapterNumber: 6, verseNumber: 5, reflectionEnglish: 'Discipline grows from self-respect, never self-hatred.', reflectionHindi: 'स्वयं को ऊँचा उठाना ही सबसे बड़ा अनुशासन है।', practiceEnglish: 'Keep one small promise you make to yourself today.', practiceHindi: 'आज स्वयं से किया एक छोटा वादा अवश्य निभाएँ।' },
      { day: 2, titleEnglish: 'The Power of Balanced Rhythm', titleHindi: 'संतुलित जीवनशैली', chapterNumber: 6, verseNumber: 17, reflectionEnglish: 'Moderation in rest, food, and work sustains clarity.', reflectionHindi: 'संतुलित आहार, विश्राम और कार्य ही दुःखहर्ता योग है।', practiceEnglish: 'Set a clear bedtime and honor it tonight.', practiceHindi: 'आज समय पर सोने का नियम निभाएँ।' },
      { day: 3, titleEnglish: 'Practice & Detachment', titleHindi: 'अभ्यास और वैराग्य', chapterNumber: 6, verseNumber: 35, reflectionEnglish: 'Return to focus every time attention drifts.', reflectionHindi: 'बार-बार शांत अभ्यास से एकाग्रता सिद्ध होती है।', practiceEnglish: 'Work in a single-tab focus session for 30 minutes.', practiceHindi: '30 मिनट केवल एक ही कार्य पर ध्यान लगाएँ।' },
      { day: 4, titleEnglish: 'Guarding the Three Gates', titleHindi: 'तीन द्वारों पर संयम', chapterNumber: 16, verseNumber: 21, reflectionEnglish: 'Notice craving, anger, and greed before they take the wheel.', reflectionHindi: 'काम, क्रोध और लोभ पर सचेत नियंत्रण रखें।', practiceEnglish: 'Pause 10 seconds before reacting to irritation.', practiceHindi: 'क्रोध आने पर तुरंत बोलने से पहले 10 सेकंड रुकें।' },
      { day: 5, titleEnglish: 'Discipline of Speech', titleHindi: 'वाणी का तप', chapterNumber: 17, verseNumber: 15, reflectionEnglish: 'Truthful, kind, calm words build trust and inner poise.', reflectionHindi: 'सत्य, मधुर और हितकारी वाणी का अभ्यास करें।', practiceEnglish: 'Avoid gossip and harsh complaints for the entire day.', practiceHindi: 'पूरे दिन किसी की अनावश्यक आलोचना से बचें।' },
      { day: 6, titleEnglish: 'Fortitude & Quiet Courage', titleHindi: 'धैर्य और तेजस्विता', chapterNumber: 16, verseNumber: 3, reflectionEnglish: 'Pair bold effort with forgiveness and calm.', reflectionHindi: 'साहस और धैर्य को विनम्रता के साथ जोड़ें।', practiceEnglish: 'Tackle your hardest task first thing in the morning.', practiceHindi: 'सुबह सबसे पहले अपना सबसे चुनौतीपूर्ण काम पूरा करें।' },
      { day: 7, titleEnglish: 'Devotion to Your Craft', titleHindi: 'स्वकर्म में सिद्धि', chapterNumber: 18, verseNumber: 45, reflectionEnglish: 'Excellence is born from showing up faithfully.', reflectionHindi: 'नियमित निष्ठा ही पूर्णता की ओर ले जाती है।', practiceEnglish: 'Review your 7-day progress and set one keystone daily habit.', practiceHindi: 'अपने 7 दिनों की यात्रा की समीक्षा करें और एक दैनिक नियम चुनें।' },
    ],
  },
  {
    slug: 'understanding-attachment-7',
    titleEnglish: '7 Days of Understanding Attachment',
    titleHindi: 'आसक्ति को समझने के 7 दिन',
    descriptionEnglish: 'Untangle emotional clinging, fear of loss, and over-attachment in relationships and goals.',
    descriptionHindi: 'संबंधों और लक्ष्यों में अत्यधिक आसक्ति तथा खोने के भय से मुक्त होना सीखें।',
    durationDays: 7,
    isPremium: true,
    steps: [
      { day: 1, titleEnglish: 'The Chain of Brooding', titleHindi: 'आसक्ति और क्रोध की श्रृंखला', chapterNumber: 2, verseNumber: 62, reflectionEnglish: 'See clearly how clinging silently creates frustration.', reflectionHindi: 'देखें कि कैसे अतिचिंतन आसक्ति और क्रोध को जन्म देता है।', practiceEnglish: 'Catch one expectation you are gripping too tightly.', practiceHindi: 'आज किसी एक कठोर अपेक्षा को ढीला छोड़ें।' },
      { day: 2, titleEnglish: 'Love Without Possessiveness', titleHindi: 'निर्मम प्रेम', chapterNumber: 12, verseNumber: 13, reflectionEnglish: 'True care gives space rather than demanding control.', reflectionHindi: 'सच्चा प्रेम अधिकार नहीं, करुणा और स्वतंत्रता देता है।', practiceEnglish: 'Appreciate someone today without asking anything in return.', practiceHindi: 'बिना किसी शर्त के आज किसी अपने के प्रति कृतज्ञता व्यक्त करें।' },
      { day: 3, titleEnglish: 'What Truly Endures', titleHindi: 'शाश्वत सत्य का बोध', chapterNumber: 2, verseNumber: 20, reflectionEnglish: 'Anchor identity in what cannot be lost.', reflectionHindi: 'अपनी पहचान अस्थायी वस्तुओं में नहीं, शाश्वत चेतना में रखें।', practiceEnglish: 'Reflect on what stays steady in you across life’s seasons.', practiceHindi: 'विचार करें कि जीवन के उतार-चढ़ाव में आपके भीतर क्या स्थिर रहा है।' },
      { day: 4, titleEnglish: 'Untouched Like a Lotus', titleHindi: 'अलिप्त जीवन कला', chapterNumber: 5, verseNumber: 10, reflectionEnglish: 'Participate warmly without drowning in outcomes.', reflectionHindi: 'संसार में पूरे भाव से सहभागी बनें, पर बंधन में न फँसें।', practiceEnglish: 'Offer your best effort today and release attachment to praise.', practiceHindi: 'आज केवल श्रेष्ठ कर्म करें, प्रशंसा की चाह छोड़ दें।' },
      { day: 5, titleEnglish: 'Seeing Equally in All', titleHindi: 'समदृष्टि का विकास', chapterNumber: 5, verseNumber: 18, reflectionEnglish: 'Expand the circle of care beyond narrow bias.', reflectionHindi: 'सीमित स्वार्थ से ऊपर उठकर सबके प्रति समभाव रखें।', practiceEnglish: 'Extend unexpected kindness to a stranger.', practiceHindi: 'आज किसी अपरिचित के प्रति दयालु व्यवहार करें।' },
      { day: 6, titleEnglish: 'Free From Enmity', titleHindi: 'निर्वैर हृदय', chapterNumber: 11, verseNumber: 55, reflectionEnglish: 'Resentment is attachment wearing armor.', reflectionHindi: 'द्वेष भी एक प्रकार की आसक्ति है; इसे त्यागने से शांति मिलती है।', practiceEnglish: 'Wish peace quietly to someone difficult.', practiceHindi: 'मन ही मन किसी कठिन व्यक्ति के कल्याण की कामना करें।' },
      { day: 7, titleEnglish: 'Guided From Within', titleHindi: 'अंतर्यामी पर विश्वास', chapterNumber: 18, verseNumber: 61, reflectionEnglish: 'Trust replaces the exhausting urge to control everything.', reflectionHindi: 'आंतरिक विश्वास नियंत्रण की थकान को मिटाता है।', practiceEnglish: 'Write a gratitude reflection closing this journey.', practiceHindi: 'इस यात्रा के समापन पर एक कृतज्ञता नोट लिखें।' },
    ],
  },
  {
    slug: '18-days-gita',
    titleEnglish: '18 Days Through the Bhagavad Gita',
    titleHindi: '18 दिनों में संपूर्ण भगवद्गीता',
    descriptionEnglish: 'Walk chapter by chapter from Arjuna’s crisis in Chapter 1 to liberation in Chapter 18.',
    descriptionHindi: 'अध्याय 1 से अध्याय 18 तक प्रतिदिन एक अध्याय के प्रमुख संदेश की गहन यात्रा।',
    durationDays: 18,
    isPremium: true,
    steps: [
      { day: 1, titleEnglish: 'Ch 1 · The Field of Conscience', titleHindi: 'अध्याय 1 · धर्मक्षेत्र', chapterNumber: 1, verseNumber: 1, reflectionEnglish: 'Every spiritual journey starts with honest awareness.', reflectionHindi: 'सच्ची यात्रा ईमानदार आत्म-निरीक्षण से आरंभ होती है।', practiceEnglish: 'Name one area where you want more clarity.', practiceHindi: 'जीवन का एक क्षेत्र चुनें जहाँ आप स्पष्टता चाहते हैं।' },
      { day: 2, titleEnglish: 'Ch 2 · Karma Yoga Foundation', titleHindi: 'अध्याय 2 · कर्मयोग का आधार', chapterNumber: 2, verseNumber: 47, reflectionEnglish: 'Devote yourself to sincere action over anxious outcomes.', reflectionHindi: 'फल की चिंता छोड़ कर्म पर केंद्रित हों।', practiceEnglish: 'Focus fully on one meaningful task today.', practiceHindi: 'आज एक प्रमुख कार्य को पूर्ण एकाग्रता से करें।' },
      { day: 3, titleEnglish: 'Ch 3 · Authentic Duty', titleHindi: 'अध्याय 3 · स्वधर्म', chapterNumber: 3, verseNumber: 35, reflectionEnglish: 'Honor your own path rather than imitating others.', reflectionHindi: 'अपना स्वाभाविक मार्ग अपनाएँ।', practiceEnglish: 'Release one comparison today.', practiceHindi: 'आज किसी एक तुलना को त्याग दें।' },
      { day: 4, titleEnglish: 'Ch 4 · Purifying Wisdom', titleHindi: 'अध्याय 4 · ज्ञान की पवित्रता', chapterNumber: 4, verseNumber: 38, reflectionEnglish: 'True knowledge clarifies and frees the heart.', reflectionHindi: 'सच्चा ज्ञान मन को निर्मल करता है।', practiceEnglish: 'Read quietly for 10 minutes today.', practiceHindi: '10 मिनट शांत स्वाध्याय करें।' },
      { day: 5, titleEnglish: 'Ch 5 · Lotus Stillness', titleHindi: 'अध्याय 5 · कमलवत जीवन', chapterNumber: 5, verseNumber: 10, reflectionEnglish: 'Live fully engaged yet inwardly free.', reflectionHindi: 'सक्रिय रहते हुए भी अनासक्त रहें।', practiceEnglish: 'Unplug cleanly after work.', practiceHindi: 'काम के बाद मन को तनाव से मुक्त करें।' },
      { day: 6, titleEnglish: 'Ch 6 · Mastering the Mind', titleHindi: 'अध्याय 6 · मन का संयम', chapterNumber: 6, verseNumber: 35, reflectionEnglish: 'Steady practice and detachment train the mind.', reflectionHindi: 'अभ्यास और वैराग्य से मन वश में होता है।', practiceEnglish: 'Sit in 5 minutes of silent breath awareness.', practiceHindi: '5 मिनट मौन ध्यान करें।' },
      { day: 7, titleEnglish: 'Ch 7 · The Unifying Thread', titleHindi: 'अध्याय 7 · एकत्व का सूत्र', chapterNumber: 7, verseNumber: 7, reflectionEnglish: 'All life is woven together like pearls on one thread.', reflectionHindi: 'संपूर्ण सृष्टि एक ही सूत्र में पिरोई है।', practiceEnglish: 'Notice three quiet blessings today.', practiceHindi: 'आज तीन छोटी कृपाओं को पहचानें।' },
      { day: 8, titleEnglish: 'Ch 8 · Remembering While Acting', titleHindi: 'अध्याय 8 · स्मरण और कर्तव्य', chapterNumber: 8, verseNumber: 7, reflectionEnglish: 'Hold stillness in your heart while meeting challenges.', reflectionHindi: 'हृदय में शांति रखकर कर्तव्य निभाएँ।', practiceEnglish: 'Pause and center before a hard task.', practiceHindi: 'कठिन कार्य से पहले शांत मन से संकल्प लें।' },
      { day: 9, titleEnglish: 'Ch 9 · Simple Devotion', titleHindi: 'अध्याय 9 · सरल भक्ति', chapterNumber: 9, verseNumber: 26, reflectionEnglish: 'A sincere heart turns simple offerings into grace.', reflectionHindi: 'प्रेमपूर्ण भाव ही सबसे बड़ी भेंट है।', practiceEnglish: 'Offer one quiet act of kindness.', practiceHindi: 'एक छोटा निस्वार्थ उपकार करें।' },
      { day: 10, titleEnglish: 'Ch 10 · Spark of Splendor', titleHindi: 'अध्याय 10 · दिव्य विभूति', chapterNumber: 10, verseNumber: 41, reflectionEnglish: 'See beauty everywhere as a reflection of the sacred.', reflectionHindi: 'हर सौंदर्य में दिव्य तेज को देखें।', practiceEnglish: 'Celebrate someone else’s excellence today.', practiceHindi: 'किसी अन्य की सफलता की खुले मन से सराहना करें।' },
      { day: 11, titleEnglish: 'Ch 11 · Zero Enmity', titleHindi: 'अध्याय 11 · निर्वैर भाव', chapterNumber: 11, verseNumber: 55, reflectionEnglish: 'Walk in wonder without carrying hatred.', reflectionHindi: 'समस्त जीवों के प्रति वैरभाव छोड़ दें।', practiceEnglish: 'Soften one resentment in your mind.', practiceHindi: 'मन से किसी एक कड़वाहट को दूर करें।' },
      { day: 12, titleEnglish: 'Ch 12 · Heart of Compassion', titleHindi: 'अध्याय 12 · करुणा और क्षमा', chapterNumber: 12, verseNumber: 13, reflectionEnglish: 'Friendliness and forgiveness reveal spiritual maturity.', reflectionHindi: 'मैत्री और क्षमा सच्चे भक्त के आभूषण हैं।', practiceEnglish: 'Forgive one small irritation gracefully.', practiceHindi: 'किसी छोटी भूल को सहजता से क्षमा करें।' },
      { day: 13, titleEnglish: 'Ch 13 · Character as Knowledge', titleHindi: 'अध्याय 13 · सद्गुण रूपी ज्ञान', chapterNumber: 13, verseNumber: 8, reflectionEnglish: 'Humility and non-harming are the true marks of wisdom.', reflectionHindi: 'विनम्रता और अहिंसा ही वास्तविक ज्ञान हैं।', practiceEnglish: 'Practice listening without interrupting.', practiceHindi: 'आज बिना टोके दूसरों की बात सुनें।' },
      { day: 14, titleEnglish: 'Ch 14 · Beyond Shifting Moods', titleHindi: 'अध्याय 14 · गुणातीत समभाव', chapterNumber: 14, verseNumber: 22, reflectionEnglish: 'Observe energy shifts without losing your center.', reflectionHindi: 'बदलती मनोदशा के साक्षी बनें।', practiceEnglish: 'Notice your mood gently at midday.', practiceHindi: 'दोपहर में एक क्षण रुककर अपनी मनःस्थिति को जानें।' },
      { day: 15, titleEnglish: 'Ch 15 · Indwelling Wisdom', titleHindi: 'अध्याय 15 · हृदयस्थ चेतना', chapterNumber: 15, verseNumber: 15, reflectionEnglish: 'Clarity and insight reside within the quiet heart.', reflectionHindi: 'स्मृति और विवेक का स्रोत भीतर ही है।', practiceEnglish: 'Spend 5 silent minutes trusting your inner compass.', practiceHindi: '5 मिनट शांत रहकर अंतर्मन को सुनें।' },
      { day: 16, titleEnglish: 'Ch 16 · Noble Qualities', titleHindi: 'अध्याय 16 · दैवी संपदा', chapterNumber: 16, verseNumber: 3, reflectionEnglish: 'Cultivate courage, patience, and purity of intent.', reflectionHindi: 'तेज, धैर्य और पवित्रता को जीवन में धारण करें।', practiceEnglish: 'Act on one value with quiet strength.', practiceHindi: 'आज किसी एक उच्च मूल्य का दृढ़ता से पालन करें।' },
      { day: 17, titleEnglish: 'Ch 17 · Faith Shapes Destiny', titleHindi: 'अध्याय 17 · श्रद्धामय जीवन', chapterNumber: 17, verseNumber: 3, reflectionEnglish: 'We gradually become what we sincerely honor.', reflectionHindi: 'हमारी श्रद्धा ही हमारा स्वरूप बनाती है।', practiceEnglish: 'Write down three values you want to live by.', practiceHindi: 'अपने तीन प्रमुख जीवन-मूल्य लिखें।' },
      { day: 18, titleEnglish: 'Ch 18 · Fearless Surrender', titleHindi: 'अध्याय 18 · मोक्ष और समर्पण', chapterNumber: 18, verseNumber: 66, reflectionEnglish: 'Step forward unburdened by grief and anchored in trust.', reflectionHindi: 'शोक छोड़ें और पूर्ण विश्वास से आगे बढ़ें।', practiceEnglish: 'Celebrate completing all 18 chapters in spirit!', practiceHindi: '18 अध्यायों की इस यात्रा के पूर्ण होने पर कृतज्ञता व्यक्त करें!' },
    ],
  },
];
