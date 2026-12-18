// Only classify known external referrers. Never send search terms or full referring URLs as event data.
if (document.referrer && window.umami) {
  const host = new URL(document.referrer).hostname;
  const sources = {
    'chatgpt.com': 'ChatGPT', 'chat.openai.com': 'ChatGPT', 'perplexity.ai': 'Perplexity',
    'gemini.google.com': 'Gemini', 'copilot.microsoft.com': 'Copilot', 'claude.ai': 'Claude',
    'chat.deepseek.com': 'DeepSeek', 'doubao.com': 'Doubao', 'kimi.com': 'Kimi',
    'kimi.moonshot.cn': 'Kimi', 'yuanbao.tencent.com': 'Yuanbao'
  };
  for (const [domain, source] of Object.entries(sources)) {
    if (host === domain || host.endsWith('.' + domain)) {
      window.umami.track('ai-referral', { source });
      break;
    }
  }
}
