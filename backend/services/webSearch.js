function decodeHtml(value) {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#x27;/gi, "'")
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#x2F;/gi, '/')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function searchBrave(query, limit) {
  const apiKey = process.env.BRAVE_SEARCH_API_KEY;
  const response = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${limit}`, {
    headers: {
      Accept: 'application/json',
      'X-Subscription-Token': apiKey
    }
  });
  if (!response.ok) throw new Error(`Brave Search returned ${response.status}`);
  const data = await response.json();
  return (data.web?.results || []).slice(0, limit).map((item) => ({
    title: item.title,
    url: item.url,
    snippet: item.description || ''
  }));
}

async function searchDuckDuckGo(query, limit) {
  const response = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
    headers: {
      'User-Agent': 'JARVIS-Personal-Assistant/1.0',
      Accept: 'text/html'
    }
  });
  if (!response.ok) throw new Error(`DuckDuckGo returned ${response.status}`);
  const html = await response.text();

  const results = [];
  const titlePattern = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gis;
  let match;
  while ((match = titlePattern.exec(html)) && results.length < limit) {
    let url = decodeHtml(match[1]);
    const uddgMatch = url.match(/[?&]uddg=([^&]+)/);
    if (uddgMatch) url = decodeURIComponent(uddgMatch[1]);

    const snippetPattern = /<a[^>]*class="result__snippet"[^>]*>(.*?)<\/a>/is;
    const snippetMatch = snippetPattern.exec(html.slice(match.index + match[0].length));
    results.push({
      title: decodeHtml(match[2]),
      url,
      snippet: snippetMatch ? decodeHtml(snippetMatch[1]) : ''
    });
  }
  return results;
}

export async function webSearch(query, limit = 5) {
  const normalizedQuery = query.trim();
  if (!normalizedQuery) throw new Error('Search query is required');
  if (normalizedQuery.length > 300) throw new Error('Search query is too long');

  const provider = process.env.BRAVE_SEARCH_API_KEY ? 'Brave Search' : 'DuckDuckGo';
  const results = provider === 'Brave Search'
    ? await searchBrave(normalizedQuery, limit)
    : await searchDuckDuckGo(normalizedQuery, limit);

  return { provider, query: normalizedQuery, results };
}
