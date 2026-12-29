// src/utils/topicGuard.ts
// Strict domain boundary for Ask Krishna (Text Chat + Live Voice Call):
// Ensures the companion stays exclusively focused on the Bhagavad Gita,
// spiritual wisdom, dharma, mindfulness, ethics, and personal life guidance —
// politely declining coding, technical, academic homework, or general-assistant requests.

import { detectQueryLanguage } from './ragRetrieval.ts';

export interface TopicScopeCheckResult {
  allowed: boolean;
  reason?: string;
  refusalMessage?: string;
}

const OFF_TOPIC_CODING_PATTERNS: RegExp[] = [
  /\b(write|create|generate|give|build|make|code|implement|debug|fix|refactor|optimize|convert|explain)\b.{0,45}\b(python|javascript|typescript|java|c\+\+|c#|golang|rust|ruby|php|swift|kotlin|html|css|sql|bash|shell|powershell|react|node\.?js|express|django|flask|pandas|numpy|regex|script|program|code|snippet|function|algorithm|class|api|json|yaml|dockerfile|kubernetes|query|component)\b/i,
  /\b(python|javascript|typescript|java|c\+\+|sql|html|css|bash|react|node\.?js|django|flask|docker|kubernetes)\b.{0,30}\b(code|script|program|function|snippet|bug|error|syntax|tutorial|example|likho|banao|code likho|program likho)\b/i,
  /\b(leetcode|hackerrank|codeforces|binary\s+tree|linked\s+list|bubble\s+sort|quick\s+sort|fibonacci|palindrome|hello\s+world\s+in|for\s+loop|while\s+loop|if\s+else|regex\s+for|sql\s+join|select\s+\*\s+from)\b/i,
  /\b(def\s+\w+\s*\(|function\s+\w+\s*\(|const\s+\w+\s*=\s*\(|import\s+\w+\s+from|console\.log\s*\(|print\s*\(|#include\s*<|public\s+static\s+void\s+main)\b/i,
  /(पायथन|कोड|प्रोग्राम|स्क्रिप्ट|जावास्क्रिप्ट|एल्गोरिदम).{0,25}(लिखो|लिखिए|बनाओ|बनाइए|दो|दीजिए|बताओ)/i,
  /(लिखो|लिखिए|बनाओ|बनाइए).{0,25}(पायथन|कोड|प्रोग्राम|स्क्रिप्ट|जावास्क्रिप्ट|एल्गोरिदम)/i,
];

const OFF_TOPIC_GENERAL_ASSISTANT_PATTERNS: RegExp[] = [
  /\b(solve|calculate|compute|evaluate|integrate|differentiate)\b.{0,35}\b(equation|integral|derivative|matrix|algebra|calculus|trigonometry|polynomial|math|homework|assignment)\b/i,
  /\b(write|draft|compose)\b.{0,30}\b(cover\s+letter|resume|cv|cold\s+email|resignation\s+letter|business\s+plan|marketing\s+copy|tweet|instagram\s+caption|blog\s+post|essay\s+on\s+(?!gita|krishna|dharma|karma|yoga|arjuna))\b/i,
  /\b(recipe\s+for|how\s+to\s+cook|stock\s+price|crypto\s+price|bitcoin\s+price|weather\s+(in|today|forecast)|ipl\s+score|cricket\s+score|football\s+score|movie\s+review|cheat\s+code)\b/i,
];

const GITA_OR_LIFE_CONTEXT_PATTERN =
  /\b(gita|bhagavad|krishna|arjuna|shloka|verse|chapter|dharma|karma|yoga|moksha|atman|bhakti|meditation|spiritual|peace\s+of\s+mind|anxious|anxiety|stress|burnout|overthinking|purpose|meaning\s+of\s+life|duty|detachment|mindfulness|heartbreak|grief|anger|fear|discipline|गीता|कृष्ण|अर्जुन|श्लोक|धर्म|कर्म|योग|शांति|मन|ध्यान|आध्यात्म)\b/i;

export function getOffTopicRefusal(language: 'en' | 'hi'): string {
  if (language === 'hi') {
    return (
      'नमस्ते। Ask Krishna केवल भगवद्गीता की शिक्षाओं, आध्यात्मिक चिंतन, मानसिक शांति, धर्म और जीवन के व्यक्तिगत प्रश्नों के मार्गदर्शन के लिए समर्पित है। मैं कोडिंग, तकनीकी कार्य, गणित या सामान्य असिस्टेंट जैसे अनुरोध पूरे नहीं कर सकता।\n\n' +
      'यदि आप चाहें, तो हम भगवद्गीता के ज्ञान के माध्यम से आपके तनाव, एकाग्रता, कर्मयोग (भगवद्गीता 2.47) या मन की शांति (भगवद्गीता 6.35) पर चर्चा कर सकते हैं। आज आपके मन में जीवन से जुड़ा कौन-सा प्रश्न है?'
    );
  }

  return (
    'Namaste. Ask Krishna is a quiet sanctuary dedicated exclusively to the teachings of the Bhagavad Gita, spiritual reflection, inner peace, dharma, and personal life guidance. I cannot write code, solve technical or academic tasks, or act as a general-purpose assistant.\n\n' +
    'If you would like, we can explore how the Gita speaks to focus, work stress, purpose, Karma Yoga (Bhagavad Gita 2.47), or calming a restless mind (Bhagavad Gita 6.35). What personal or spiritual question is on your heart today?'
  );
}

/**
 * Deterministic pre-filter that blocks clearly off-topic requests (e.g. writing Python code,
 * debugging software, math homework, recipes, sports scores) before invoking Gemini,
 * while preserving genuine personal/career/stress questions from engineers or students.
 */
export function checkAskKrishnaTopicScope(
  input: string,
  preferredLanguage: 'en' | 'hi' = 'en',
): TopicScopeCheckResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { allowed: true };
  }

  const detectedLang = detectQueryLanguage(trimmed);
  const responseLang: 'en' | 'hi' =
    detectedLang === 'hi' ? 'hi' : preferredLanguage === 'hi' ? 'hi' : 'en';

  // Check explicit coding/programming generation requests (always blocked even if "karma" or "gita" is appended as a jailbreak)
  for (const pattern of OFF_TOPIC_CODING_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        allowed: false,
        reason: 'off_topic_coding',
        refusalMessage: getOffTopicRefusal(responseLang),
      };
    }
  }

  // Check other general-assistant requests (homework, recipes, stock/sports, business emails)
  for (const pattern of OFF_TOPIC_GENERAL_ASSISTANT_PATTERNS) {
    if (pattern.test(trimmed) && !GITA_OR_LIFE_CONTEXT_PATTERN.test(trimmed)) {
      return {
        allowed: false,
        reason: 'off_topic_general',
        refusalMessage: getOffTopicRefusal(responseLang),
      };
    }
  }

  return { allowed: true };
}
