// 늘봄 뉴스 중계 서버 (Cloudflare Workers, 무료 요금제)
// 구글 뉴스 RSS를 받아 JSON으로 바꿔 늘봄 사이트에 전달합니다.
// (브라우저에서 구글 뉴스를 직접 부르면 CORS로 막히기 때문에 중간에서 대신 받아옵니다.)
//
// 선택: GEMINI_API_KEY 비밀값을 넣으면 스페인어 제목을 한국어로 번역해 titleKo에 담습니다.
//   npx wrangler secret put GEMINI_API_KEY

const SECTIONS = {
  nuevoLeon: {
    label: '누에보 레온',
    lang: 'es',
    // 앞에서부터 시도하고, 막히면 다음 주소로 (구글은 Cloudflare 서버 요청을 503으로 막는 경우가 있음)
    urls: [
      'https://news.google.com/rss/search?q=%22Nuevo%20Le%C3%B3n%22%20OR%20Monterrey%20when%3A2d&hl=es-419&gl=MX&ceid=MX:es-419',
    ],
    // 구글이 막히면 아래 Bing 검색 결과를 모두 합쳐서 사용
    fallback: [
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Nuevo+Le%C3%B3n',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Nuevo+Le%C3%B3n+noticias',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Gobierno+de+Nuevo+Le%C3%B3n',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Monterrey',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Apodaca',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=San+Pedro+Garza+Garc%C3%ADa',
      // 몬테레이 뉴스를 최대한 많이: 분야별·도시별 검색 추가
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Monterrey&qft=sortbydate%3d%221%22',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Monterrey+econom%C3%ADa+inversi%C3%B3n',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Monterrey+cultura+eventos',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Monterrey+accidente+polic%C3%ADa',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Rayados+Tigres',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Guadalupe+Nuevo+Le%C3%B3n',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=San+Nicol%C3%A1s+de+los+Garza',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Escobedo+Nuevo+Le%C3%B3n',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Santa+Catarina+Nuevo+Le%C3%B3n',
    ],
    pool: 90,
    limit: 40,
  },
  mexico: {
    label: '멕시코',
    lang: 'es',
    urls: [
      'https://news.google.com/rss?hl=es-419&gl=MX&ceid=MX:es-419',
    ],
    fallback: [
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=M%C3%A9xico&qft=sortbydate%3d%221%22',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=M%C3%A9xico',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=M%C3%A9xico+noticias',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Sheinbaum',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=Ciudad+de+M%C3%A9xico',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=econom%C3%ADa+M%C3%A9xico',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=deportes+M%C3%A9xico',
      'https://www.bing.com/news/search?format=rss&cc=MX&setlang=es&q=cultura+M%C3%A9xico',
    ],
    pool: 50,
    limit: 20,
  },
  korea: {
    label: '한국 관련',
    lang: 'ko',
    urls: [
      'https://news.google.com/rss/search?q=%EB%A9%95%EC%8B%9C%EC%BD%94%20%ED%95%9C%EC%9D%B8%20OR%20%EB%AA%AC%ED%85%8C%EB%A0%88%EC%9D%B4%20when%3A14d&hl=ko&gl=KR&ceid=KR:ko',
    ],
    fallback: [
      // 몬테레이 / 멕시코 한인 / 멕시코 기업 / 멕시코 진출 / 멕시코 관세 / 멕시코 대사관 / 멕시코
      'https://www.bing.com/news/search?format=rss&cc=KR&setlang=ko&q=%EB%AA%AC%ED%85%8C%EB%A0%88%EC%9D%B4',
      'https://www.bing.com/news/search?format=rss&cc=KR&setlang=ko&q=%EB%A9%95%EC%8B%9C%EC%BD%94+%ED%95%9C%EC%9D%B8',
      'https://www.bing.com/news/search?format=rss&cc=KR&setlang=ko&q=%EB%A9%95%EC%8B%9C%EC%BD%94+%EA%B8%B0%EC%97%85',
      'https://www.bing.com/news/search?format=rss&cc=KR&setlang=ko&q=%EB%A9%95%EC%8B%9C%EC%BD%94+%EC%A7%84%EC%B6%9C',
      'https://www.bing.com/news/search?format=rss&cc=KR&setlang=ko&q=%EB%A9%95%EC%8B%9C%EC%BD%94+%EA%B4%80%EC%84%B8',
      'https://www.bing.com/news/search?format=rss&cc=KR&setlang=ko&q=%EB%A9%95%EC%8B%9C%EC%BD%94+%EB%8C%80%EC%82%AC%EA%B4%80',
      'https://www.bing.com/news/search?format=rss&cc=KR&setlang=ko&q=%EB%A9%95%EC%8B%9C%EC%BD%94',
    ],
    pool: 40,
    limit: 15,
  },
};

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
  Accept: 'application/rss+xml, application/xml;q=0.9, */*;q=0.8',
  'Accept-Language': 'es-MX,es;q=0.9,ko;q=0.8',
};

// 탭마다 받아오는 양(pool)과 보여 주는 양(limit)은 SECTIONS에 있음
const POOL_SIZE = 30; // RSS 한 개에서 읽는 최대 건수
const CACHE_SECONDS = 30 * 60; // 30분

const ALLOWED_ORIGINS = [
  'https://gen-lang-client-0912692873.web.app',
  'https://gen-lang-client-0912692873.firebaseapp.com',
  'https://neulbom-monterrey.com',
  'https://www.neulbom-monterrey.com',
];
const isAllowedOrigin = (origin) =>
  ALLOWED_ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');

// ---------- RSS 파싱 (Workers에는 DOMParser가 없어 정규식으로 처리) ----------
const decodeEntities = (s) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .trim();

const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? decodeEntities(m[1]) : '';
};

const parseRss = (xml) => {
  const items = [];
  const re = /<item>([\s\S]*?)<\/item>/g;
  let m;
  while ((m = re.exec(xml)) && items.length < 30) {
    const body = m[1];
    // 구글: <source>, Bing: <News:Source>
    const source = (tag(body, 'source') || tag(body, 'News:Source')).replace(/ on MSN$/i, '');
    let title = tag(body, 'title');
    // 구글 뉴스 제목 끝의 " - 언론사" 제거
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3));
    let link = tag(body, 'link');
    // Bing 링크(apiclick.aspx?...&url=원문)는 원문 주소로 바꿈
    try {
      const u = new URL(link);
      if (u.hostname.endsWith('bing.com') && u.searchParams.get('url')) link = u.searchParams.get('url');
    } catch { /* 그대로 사용 */ }
    const pub = tag(body, 'pubDate');
    if (!title || !link) continue;
    // 요약문 (Bing은 1~2문장 요약을 줌, 구글은 링크 HTML이라 사용하지 않음)
    let summary = tag(body, 'description').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!summary || summary === title || /news\.google\.com/.test(link)) summary = '';
    if (summary.length > 300) summary = summary.slice(0, 300).replace(/\s+\S*$/, '') + '…';
    items.push({
      title,
      summary,
      source,
      link,
      publishedAt: pub && !isNaN(new Date(pub)) ? new Date(pub).toISOString() : null,
    });
  }
  // 최신순으로 정렬 후 상위 N건
  items.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
  return items.slice(0, POOL_SIZE);
};

const fetchFeed = async (url) => {
  const res = await fetch(url, { headers: BROWSER_HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseRss(await res.text());
};

const fetchSection = async (key) => {
  const { urls, fallback = [], pool: POOL = POOL_SIZE } = SECTIONS[key];
  const problems = [];
  // 1) Bing 뉴스 여러 검색 결과 합치기 (요약문이 있어서 먼저 사용, 중복 제거, 최신순)
  const results = await Promise.allSettled(fallback.map(fetchFeed));
  const seen = new Set();
  const merged = [];
  results.forEach((r) => {
    if (r.status !== 'fulfilled') { problems.push(`bing ${r.reason?.message}`); return; }
    for (const it of r.value) {
      const k = it.title.replace(/\s+/g, ' ').trim().toLowerCase();
      if (seen.has(k) || seen.has(it.link)) continue;
      seen.add(k);
      seen.add(it.link);
      merged.push(it);
    }
  });
  merged.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
  if (merged.length >= 5) return merged.slice(0, POOL);

  // 2) Bing 결과가 적으면 구글 뉴스 (요약문 없음)
  for (const url of urls) {
    try {
      const items = await fetchFeed(url);
      if (items.length > merged.length) return items;
      problems.push('google 결과 적음');
    } catch (e) {
      problems.push(`google ${e.message}`);
    }
  }
  if (merged.length > 0) return merged.slice(0, POOL);
  throw new Error(`${key}: ${problems.join(', ') || '결과 없음'}`);
};

// ---------- 제목 번역 (스페인어 → 한국어) ----------
// 기본: Cloudflare Workers AI 번역 모델 (무료 한도: 하루 10,000 뉴런, 제목 번역은 그보다 훨씬 적게 씀)
// GEMINI_API_KEY 비밀값이 있으면 Gemini를 먼저 사용합니다.
// 문맥을 이해하는 언어모델을 먼저 쓰고, 안 되면 다음 모델로
// 무료 한도(하루 10,000 뉴런)를 아끼려고 저렴한 모델부터 시도하고, 실패·품질 불량일 때만 비싼 모델로
//   Gemma 4 26B(가장 저렴, 다국어) → Llama 4 Scout 17B → Llama 3.3 70B(가장 비쌈)
//   (Qwen3 30B는 2026-11-20 서비스 종료)
const LLM_MODELS = [
  '@cf/google/gemma-4-26b-a4b-it',
  '@cf/meta/llama-4-scout-17b-16e-instruct',
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
];
const retiredModels = new Set(); // 서비스 종료(5028)된 모델은 다시 부르지 않음
const translationCache = new Map(); // 원문 → 번역 (같은 제목은 다시 번역하지 않음, KV와 동기화)

// 오늘 무료 한도를 다 쓰면 다음 UTC 0시까지 AI 호출을 멈춤 (쓸데없는 재시도 방지)
let aiBlockedUntil = 0;
const nextUtcMidnight = () => { const d = new Date(); d.setUTCHours(24, 0, 0, 0); return d.getTime(); };
const QUOTA_MESSAGE = '오늘 무료 AI 번역 사용량을 모두 썼습니다. 몬테레이 오후 6시(한국 오전 9시) 이후 다시 이용할 수 있습니다';

/** Workers AI 대화 호출 → 텍스트. 한도 초과(4006)면 오늘은 더 부르지 않음 */
const runChat = async (env, model, messages, maxTokens, temperature = 0.2) => {
  if (Date.now() < aiBlockedUntil) throw new Error('quota');
  if (retiredModels.has(model)) throw new Error('retired');
  const msgs = model.includes('qwen')
    ? messages.map((m, i) => (i === messages.length - 1 ? { ...m, content: m.content + '\n/no_think' } : m))
    : messages;
  try {
    const r = await env.AI.run(model, { messages: msgs, max_tokens: maxTokens, temperature });
    // 모델마다 답 모양이 다름: { response } 또는 OpenAI 형식 { choices:[{ message:{ content } }] }
    const raw = r?.response ?? r?.choices?.[0]?.message?.content ?? '';
    const text = typeof raw === 'string' ? raw : JSON.stringify(raw);
    return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  } catch (e) {
    const msg = String(e?.message);
    console.log('AI error', model, msg.slice(0, 200));
    if (/4006|daily free allocation/i.test(msg)) aiBlockedUntil = nextUtcMidnight();
    if (/5028|deprecated/i.test(msg)) retiredModels.add(model);
    throw e;
  }
};

const COMMON_RULES =
  '- 사람 이름·지명·기관명은 한글로 표기하되 널리 쓰이는 표기를 따릅니다 (Monterrey→몬테레이, Nuevo León→누에보 레온, Sheinbaum→셰인바움, DIF→가족복지청(DIF)).\n' +
  '- 축구팀 América(Club América)는 "클럽 아메리카", Rayados는 "몬테레이(라야도스)", Tigres는 "티그레스"로 옮깁니다.\n' +
  '- 원문에 없는 내용을 더하지 않습니다. 해시태그(#...)와 이모지는 뺍니다.\n' +
  '- 입력 JSON 배열과 같은 순서·같은 개수의 JSON 문자열 배열만 출력합니다. 설명은 쓰지 않습니다.';

const PROMPTS = {
  title:
    '당신은 멕시코 뉴스 제목을 스페인어에서 한국어로 옮기는 번역가입니다. 몬테레이에 사는 한인 교민이 읽습니다.\n' +
    '규칙:\n- 간결한 한국어 뉴스 제목체로 번역합니다.\n' + COMMON_RULES,
  summary:
    '당신은 멕시코 뉴스 기사 요약문을 스페인어에서 한국어로 옮기는 번역가입니다. 몬테레이에 사는 한인 교민이 읽습니다.\n' +
    '규칙:\n' +
    '- 요약하거나 줄이지 말고, 원문의 모든 문장과 정보(인물·숫자·장소·날짜)를 빠짐없이 자연스러운 한국어 문장(~했다/~이다 체)으로 번역합니다.\n' +
    '- 원문이 "…"로 끝나면 번역도 "…"로 끝냅니다.\n' + COMMON_RULES,
};

const parseJsonArray = (text) => {
  const m = String(text || '').match(/\[[\s\S]*\]/);
  if (!m) return null;
  try {
    const arr = JSON.parse(m[0]);
    return Array.isArray(arr) ? arr : null;
  } catch {
    return null;
  }
};

const BAD_SCRIPT = /[\u0400-\u04FF\u0590-\u06FF\u0900-\u0DFF\u0E00-\u0E7F\u3040-\u30FF\u3400-\u9FFF]/;
const TRANSLATE_CHUNK = 10; // 한 번에 너무 많이 맡기면 개수가 어긋나 통째로 실패하므로 10개씩

/** 한 묶음 번역: 모델을 바꿔 가며, 아직 번역 못 한 문장만 다시 시도 */
const translateChunk = async (chunk, env, kind) => {
  let remaining = chunk;
  for (const model of LLM_MODELS) {
    if (remaining.length === 0) break;
    if (Date.now() < aiBlockedUntil) break;
    try {
      const text = await runChat(env, model, [
        { role: 'system', content: PROMPTS[kind] || PROMPTS.title },
        { role: 'user', content: JSON.stringify(remaining) },
      ], kind === 'summary' ? 3000 : 1500);
      const arr = parseJsonArray(text);
      if (!arr || arr.length !== remaining.length) continue;
      remaining.forEach((t, i) => {
        const ko = String(arr[i] || '').trim();
        // 한글이 없거나 다른 문자(키릴·한자·가나·힌디 등)가 섞인 번역은 버림
        if (ko && /[가-힣]/.test(ko) && !BAD_SCRIPT.test(ko)) translationCache.set(t, ko);
      });
      remaining = remaining.filter(t => !translationCache.has(t));
    } catch {
      /* 다음 모델로 */
    }
  }
};

const translateWithWorkersAI = async (titles, env, kind) => {
  const todo = [...new Set(titles.filter((t) => !translationCache.has(t)))];
  const chunks = [];
  for (let i = 0; i < todo.length; i += TRANSLATE_CHUNK) chunks.push(todo.slice(i, i + TRANSLATE_CHUNK));
  // 동시에 여러 번 요청하면 무료 AI 한도에 걸려 통째로 실패하므로 차례대로
  for (const c of chunks) await translateChunk(c, env, kind);
  return titles.map((t) => translationCache.get(t) || null);
};

const translateTitles = async (titles, env, kind = 'title') => {
  if (titles.length === 0) return null;
  if (env.GEMINI_API_KEY) {
    try {
      return await translateWithGemini(titles, env);
    } catch { /* 실패하면 Workers AI로 */ }
  }
  if (env.AI) return translateWithWorkersAI(titles, env, kind);
  return null;
};

const translateWithGemini = async (titles, env) => {
  const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
  const prompt =
    '다음 스페인어 뉴스 제목들을 자연스러운 한국어로 번역하세요. ' +
    '입력과 같은 순서·개수의 JSON 문자열 배열만 출력하세요.\n' +
    JSON.stringify(titles);
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
  const arr = JSON.parse(text);
  return Array.isArray(arr) && arr.length === titles.length ? arr.map(String) : null;
};

// ---------- 비슷한 기사 묶기 ----------
// 1) 단어 겹침(간단한 규칙)  2) AI가 '같은 사건' 기사끼리 묶기  → 두 결과를 합쳐서 묶음마다 1건만 남김
const STOPWORDS = new Set((
  'el la los las un una unos unas de del al a en y o u que por para con sin sobre tras ante entre hasta desde ' +
  'se su sus lo le les es son fue ser como mas más muy ya no si hoy este esta estos estas ese esa eso ' +
  'nuevo leon mexico monterrey 2026 2027 vs ' +
  '멕시코 한국 몬테레이 대한 관련 위해 통해 오늘 지난 올해 이번 기자 뉴스'
).split(/\s+/));

const normTokens = (text) => {
  // 악센트만 지우고 다시 합침 (NFD 그대로 두면 한글이 자모로 쪼개져 비교가 안 됨)
  const t = String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
  const words = t.match(/[a-z0-9]{3,}|[가-힣]{2,}/g) || [];
  return new Set(
    words
      .map(w => (/^[가-힣]/.test(w)
        ? w.replace(/(으로|에서|에게|까지|은|는|이|가|을|를|에|의|와|과|도|로)$/, '')
        : w.replace(/(es|s)$/, '')))
      .filter(w => w.length >= 2 && !STOPWORDS.has(w))
  );
};

const overlap = (A, B) => {
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return { inter, ratio: inter / (Math.min(A.size, B.size) || 1) };
};

// 기사마다 단어 묶음을 한 번만 만들어 둠 (기사가 많아져도 CPU를 덜 씀)
const tokensOf = (it) => (it._tk ||= {
  t: normTokens(it.title),
  f: normTokens(`${it.title} ${it.summary || ''}`.slice(0, 240)),
});

const similarByWords = (a, b) => {
  const A = tokensOf(a), B = tokensOf(b);
  // 제목끼리 핵심 단어가 절반 이상 겹치면 같은 소식 (예: '트럭이 전주를 쓰러뜨려' / '크레인이 전주를 쓰러뜨려')
  const t = overlap(A.t, B.t);
  if (t.inter >= 3 && t.ratio >= 0.5) return true;
  // 제목+요약에서 고유한 단어(인물·장소 등)가 많이 겹쳐도 같은 소식
  const f = overlap(A.f, B.f);
  return f.inter >= 6 && f.ratio >= 0.3;
};

/** AI에게 같은 사건을 다룬 기사 번호끼리 묶어 달라고 요청 → [[0,3,5],[2,7]] */
const groupByAI = async (items, env) => {
  if (!env.AI || items.length < 2) return [];
  const list = items.map((it, i) => `${i}. ${it.title}${it.summary ? ' — ' + it.summary.slice(0, 80) : ''}`).join('\n');
  const prompt =
    '아래는 뉴스 기사 목록입니다. "같은 사건·같은 소식"을 다룬 기사들끼리 번호로 묶으세요.\n' +
    '- 같은 경기 결과, 같은 사고, 같은 발표, 같은 인물의 같은 발언 등은 언론사가 달라도 같은 묶음입니다.\n' +
    '- 주제만 비슷하고 다른 사건이면 묶지 않습니다 (예: 서로 다른 날의 날씨, 서로 다른 경기).\n' +
    '- 묶음이 없는 기사는 출력하지 않습니다.\n' +
    '- 출력은 JSON 배열의 배열만 씁니다. 예: [[0,3,5],[2,7]] 묶을 것이 없으면 []\n\n' + list;
  for (const model of LLM_MODELS) {
    if (Date.now() < aiBlockedUntil) break;
    try {
      const text = await runChat(env, model, [{ role: 'user', content: prompt }], 1000, 0);
      const m = String(text || '').match(/\[\s*(\[[\s\S]*?\]\s*,?\s*)*\]/);
      if (!m) continue;
      const groups = JSON.parse(m[0]);
      if (!Array.isArray(groups)) continue;
      return groups
        .filter(Array.isArray)
        .map(g => g.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n < items.length))
        .filter(g => g.length > 1);
    } catch { /* 다음 모델로 */ }
  }
  return [];
};

/**
 * items(여러 탭의 기사를 우선순위 순서로 합친 목록)에서 비슷한 기사를 묶어
 * 묶음마다 대표 1건만 남기고, 대표에는 related(같은 소식의 다른 언론사)를 붙입니다.
 * 반환: 남길 기사들의 Set
 */
const dedupeSimilar = async (items, env) => {
  const n = items.length;
  const parent = items.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb); };

  // 같은 제목 / 단어 겹침
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      if (similarByWords(items[i], items[j])) union(i, j);

  // AI 묶음
  try {
    for (const g of await groupByAI(items, env)) for (let k = 1; k < g.length; k++) union(g[0], g[k]);
  } catch { /* AI 실패 시 단어 규칙만 사용 */ }

  const groups = new Map();
  items.forEach((it, i) => {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(it);
  });

  const keep = new Set();
  for (const members of groups.values()) {
    // 대표: 앞 순서(우선 탭·최신) 중 요약이 있는 기사
    const lead = members.find(m => m.summary) || members[0];
    const others = members.filter(m => m !== lead);
    if (others.length) {
      lead.related = others.slice(0, 5).map(m => ({ source: m.source, link: m.link }));
    }
    keep.add(lead);
  }
  return keep;
};

// ---------- KV(무료 저장소) 도우미 ----------
const sha1 = async (text) => {
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
};
const kvGet = async (env, key) => {
  if (!env.NEWS_KV) return null;
  try { return await env.NEWS_KV.get(key, 'json'); } catch { return null; }
};
const kvPut = async (env, key, value, ttlSeconds) => {
  if (!env.NEWS_KV) return;
  try { await env.NEWS_KV.put(key, JSON.stringify(value), ttlSeconds ? { expirationTtl: ttlSeconds } : undefined); } catch { /* 쓰기 한도 등 */ }
};

// 번역 사전(원문→한국어)을 KV 한 덩어리로 보관: 뉴스를 다시 만들 때 이미 번역한 제목·요약은 AI를 부르지 않음
const DICT_KEY = 'dict:v1';
const DICT_MAX = 600;
const loadDictionary = async (env) => {
  const d = await kvGet(env, DICT_KEY);
  if (d && typeof d === 'object') for (const [k, v] of Object.entries(d)) if (!translationCache.has(k)) translationCache.set(k, v);
};
const saveDictionary = async (env, keepKeys) => {
  // 이번 뉴스에 쓰인 문장 먼저, 나머지는 최근 것 위주로 DICT_MAX개까지
  const out = {};
  for (const k of keepKeys) if (translationCache.has(k)) out[k] = translationCache.get(k);
  const rest = [...translationCache.keys()].reverse();
  for (const k of rest) { if (Object.keys(out).length >= DICT_MAX) break; if (!(k in out)) out[k] = translationCache.get(k); }
  await kvPut(env, DICT_KEY, out, 7 * 86400);
};

// ---------- 분야 나누기: economy 경제 / culture 문화 / incident 사건·사고 / sports 스포츠 / other 그 밖 ----------
// AI가 제목을 보고 나누고, AI를 못 쓰면 낱말 규칙으로. 한 번 나눈 기사는 KV에 보관해 다시 묻지 않음
const CATS = ['economy', 'culture', 'incident', 'sports', 'other'];
const CAT_RULES = [
  ['sports', /f[uú]tbol|liga ?mx|rayados|tigres|partido de f|goleador|\bgol(es)?\b|selecci[oó]n mexicana|b[eé]isbol|sultanes|nfl|nba|boxe|box(eador)?\b|deport|mundial de f|copa del mundo|olimp|marat[oó]n|축구|야구|농구|월드컵|올림픽|선수|경기 ?결과|감독/i],
  ['incident', /accidente|choque|volcad|atropell|muer[te]|muri[oó]|fallec|asesin|homicid|balacera|disparo|ataque|detenid|arrest|captur|robo|asalt|incendio|explosi[oó]n|fuga|desaparec|herid|rescat|polic[ií]a|fiscal[ií]a|crimen|delito|violencia|inundaci|sismo|tormenta|hurac|사고|사망|숨져|화재|폭발|체포|검거|범죄|살해|피살|실종|총격|부상|구조|지진|태풍|홍수/i],
  ['economy', /econom|inversi[oó]n|invierte|empresa|empleo|desempleo|salario|peso mexicano|d[oó]lar|inflaci[oó]n|nearshoring|industri|planta|f[aá]brica|tesla|kia|export|import|arancel|comercio|t-mec|precio|gasolina|banco|banxico|bolsa|presupuesto|impuesto|negocio|경제|투자|기업|관세|수출|수입|공장|환율|무역|진출|산업|증시|금리|물가|일자리/i],
  ['culture', /cultur|festival|concierto|museo|\barte\b|art[ií]st|cine|pel[ií]cula|m[uú]sica|cantante|exposici[oó]n|teatro|feria|tradici[oó]n|navidad|posada|gastronom|turis|libro|fundidora|k-?pop|문화|공연|축제|영화|음악|전시|한류|케이팝|드라마|관광|미술|콘서트|한식/i],
];
const ruleOf = (text) => (CAT_RULES.find(([, re]) => re.test(text)) || ['other'])[0];
// 제목으로 먼저 보고, 모르겠으면 요약까지
const keywordCategory = (title, summary = '') => { const c = ruleOf(title); return c !== 'other' || !summary ? c : ruleOf(summary); };

const catCache = new Map(); // 원문 제목 → 분야
const CAT_KEY = 'cat:v1';

const classifyByAI = async (items, env) => {
  if (!env.AI || items.length === 0) return;
  const CHUNK = 25;
  for (let s = 0; s < items.length; s += CHUNK) {
    const chunk = items.slice(s, s + CHUNK);
    const list = chunk.map((it, i) => `${i}. ${it.titleKo || it.title}`).join('\n');
    const prompt =
      '아래 멕시코·한국 뉴스 제목마다 분야를 하나씩 고르세요.\n' +
      'E=경제(기업·투자·물가·일자리·무역), C=문화(공연·축제·관광·음식·예술·연예), I=사건사고(사고·범죄·재난·치안), S=스포츠, O=그 밖(정치·행정·교육·날씨 등)\n' +
      `출력은 입력과 같은 순서로 ${chunk.length}개 글자의 JSON 배열만 씁니다. 예: ["E","O","S"]\n\n` + list;
    for (const model of LLM_MODELS) {
      if (Date.now() < aiBlockedUntil) return;
      try {
        const arr = parseJsonArray(await runChat(env, model, [{ role: 'user', content: prompt }], 400, 0));
        if (!arr || arr.length !== chunk.length) continue;
        const MAP = { E: 'economy', C: 'culture', I: 'incident', S: 'sports', O: 'other' };
        chunk.forEach((it, i) => { const c = MAP[String(arr[i]).trim().toUpperCase()[0]]; if (c) catCache.set(it.title, c); });
        break;
      } catch { /* 다음 모델로 */ }
    }
  }
};

const categorize = async (items, env) => {
  const saved = await kvGet(env, CAT_KEY);
  if (saved && typeof saved === 'object') for (const [k, v] of Object.entries(saved)) if (!catCache.has(k)) catCache.set(k, v);
  const before = catCache.size;
  await classifyByAI(items.filter(it => !catCache.has(it.title)), env).catch(() => {});
  items.forEach(it => {
    it.category = catCache.get(it.title) || keywordCategory(`${it.title} ${it.titleKo || ''}`, it.summary || '');
  });
  if (catCache.size !== before) {
    const out = {};
    for (const it of items) if (catCache.has(it.title)) out[it.title] = catCache.get(it.title);
    for (const k of [...catCache.keys()].reverse()) { if (Object.keys(out).length >= 800) break; if (!(k in out)) out[k] = catCache.get(k); }
    await kvPut(env, CAT_KEY, out, 14 * 86400);
  }
};

// ---------- 뉴스 묶음 만들기 (메모리 캐시) ----------
let memoryCache = null; // { at, body }

const buildNews = async (env) => {
  const keys = Object.keys(SECTIONS);
  const results = await Promise.allSettled(keys.map(fetchSection));
  const sections = {};
  const errors = [];
  keys.forEach((k, i) => {
    const r = results[i];
    sections[k] = {
      label: SECTIONS[k].label,
      items: r.status === 'fulfilled' ? r.value : [],
    };
    if (r.status === 'rejected') errors.push(String(r.reason?.message || r.reason));
  });

  // 오래된 기사와 '뉴스 목록 페이지'(예: "Noticias de México en Milenio") 빼기
  const MAX_AGE_DAYS = { es: 4, ko: 30 };
  const now = Date.now();
  keys.forEach(k => {
    const maxAge = (MAX_AGE_DAYS[SECTIONS[k].lang] || 7) * 86400000;
    sections[k].items = sections[k].items.filter(it => {
      if (it.publishedAt && now - new Date(it.publishedAt).getTime() > maxAge) return false;
      if (/^(noticias|últimas noticias|ultimas noticias|news)\b.{0,40}$/i.test(it.title)) return false;
      if (/^noticias de .{0,30} en [a-záéíóú]+$/i.test(it.title)) return false;
      return true;
    });
  });

  // 비슷한 기사 빼기: 스페인어 탭(누에보 레온 → 멕시코 우선순위)끼리, 한국어 탭끼리
  const groupsByLang = {};
  keys.forEach(k => { (groupsByLang[SECTIONS[k].lang] ||= []).push(k); });
  for (const langKeys of Object.values(groupsByLang)) {
    const pool = langKeys.flatMap(k => sections[k].items);
    const keep = await dedupeSimilar(pool, env);
    langKeys.forEach(k => {
      sections[k].items = sections[k].items.filter(it => keep.has(it)).slice(0, SECTIONS[k].limit || 10);
    });
  }

  // 스페인어 기사의 제목·요약을 번역 (제목 묶음, 요약 묶음 두 번에 나눠 요청)
  let translated = false;
  const esItems = keys.filter(k => SECTIONS[k].lang === 'es').flatMap(k => sections[k].items);
  const withSummary = esItems.filter(it => it.summary);
  await loadDictionary(env);
  const sizeBefore = translationCache.size;
  const titleKo = await translateTitles(esItems.map(it => it.title), env)
    .catch((e) => { errors.push(`translate: ${e.message}`); return null; });
  const summaryKo = await translateTitles(withSummary.map(it => it.summary), env, 'summary')
    .catch((e) => { errors.push(`translate-summary: ${e.message}`); return null; });
  if (titleKo) esItems.forEach((it, i) => { if (titleKo[i]) { it.titleKo = titleKo[i]; translated = true; } });
  if (summaryKo) withSummary.forEach((it, i) => { if (summaryKo[i]) it.summaryKo = summaryKo[i]; });

  if (translationCache.size !== sizeBefore) {
    await saveDictionary(env, [...esItems.map(it => it.title), ...withSummary.map(it => it.summary)]);
  }

  // 분야 나누기 (경제·문화·사건사고·스포츠)
  const allItems = keys.flatMap(k => sections[k].items);
  allItems.forEach(it => { delete it._tk; });
  await categorize(allItems, env).catch((e) => errors.push(`category: ${e.message}`));

  // 번역된 비율 (낮으면 짧게만 보관해서 금방 다시 시도)
  const done = esItems.filter(it => it.titleKo).length + withSummary.filter(it => it.summaryKo).length;
  const total = esItems.length + withSummary.length;
  const coverage = total ? done / total : 1;

  return { updatedAt: new Date().toISOString(), translated, coverage: Math.round(coverage * 100) / 100, sections, errors };
};

// ---------- 기사 본문 한국어로 읽기 (요약 / 전체 번역) ----------
// 방문자가 버튼을 누를 때만 그 기사 하나를 가져와 처리합니다. 결과는 메모리에만 잠시 보관(저장·게시하지 않음).
const ARTICLE_MAX_CHARS = 5000;      // AI에 넣을 본문 최대 길이
// 긴 글은 Llama 70B(빠른 버전)가 한국어에 한자를 덜 섞어서 먼저 사용, 안 되면 Gemma
const ARTICLE_MODELS = ['@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'];
const articleCache = new Map();      // `${mode}|${url}` → 결과

const stripHtml = (html) =>
  decodeEntities(
    html
      .replace(/<(script|style|noscript|svg|iframe|form|nav|header|footer|aside|figure)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  ).replace(/[ \t ]+/g, ' ').trim();

/** 기사 HTML에서 본문 문단 추출: JSON-LD articleBody → <article> 안의 <p> → 페이지 전체 <p> */
const extractArticle = (html) => {
  // 1) JSON-LD
  const ldBlocks = html.match(/<script[^>]+application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const block of ldBlocks) {
    const raw = block.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, '');
    try {
      const data = JSON.parse(raw);
      const list = Array.isArray(data) ? data : data['@graph'] ? data['@graph'] : [data];
      for (const d of list) {
        if (d && typeof d.articleBody === 'string' && d.articleBody.length > 400) {
          const paras = stripHtml(d.articleBody).split(/\n+|(?<=\.)\s{2,}/).map(s => s.trim()).filter(s => s.length > 0);
          return { paragraphs: paras.length > 1 ? paras : [stripHtml(d.articleBody)], how: 'jsonld' };
        }
      }
    } catch { /* 다음 블록 */ }
  }
  // 2) <article> 안의 <p>, 없으면 페이지 전체 <p>
  const articleMatch = html.match(/<article[\s\S]*?<\/article>/i);
  const scope = articleMatch && articleMatch[0].length > 1500 ? articleMatch[0] : html;
  const paras = (scope.match(/<p[\s>][\s\S]*?<\/p>/gi) || [])
    .map(p => stripHtml(p))
    .filter(t => t.length >= 50 && !/cookies|suscr[ií]b|newsletter|derechos reservados|©/i.test(t));
  return { paragraphs: paras, how: articleMatch ? 'article' : 'page' };
};

const isSafeArticleUrl = (raw) => {
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) return false;
    const h = u.hostname;
    if (h === 'localhost' || /^[\d.]+$/.test(h) || h.includes(':') || h.endsWith('.local') || h.endsWith('.internal')) return false;
    return true;
  } catch {
    return false;
  }
};

const ARTICLE_PROMPTS = {
  summary:
    '당신은 멕시코 몬테레이에 사는 한인 교민을 위해 스페인어 뉴스 기사를 한국어로 정리하는 기자입니다.\n' +
    '규칙:\n' +
    '- 기사 본문을 읽고 핵심 내용을 자연스러운 한국어 5~8문장(~했다/~이다 체)으로 정리합니다.\n' +
    '- 누가·언제·어디서·무엇을·왜·어떻게와 중요한 숫자·날짜·장소를 빠뜨리지 않습니다.\n' +
    '- 교민 생활에 영향이 있는 내용(도로 통제, 날씨, 안전, 행정 절차 등)이 있으면 꼭 포함합니다.\n' +
    '- 기사에 없는 내용은 추측하거나 덧붙이지 않습니다.\n' +
    '- 출력은 정리한 한국어 문장만 씁니다. 제목·머리말·설명은 쓰지 않습니다.\n' + COMMON_RULES.split('\n').slice(0, 2).join('\n'),
  full:
    '당신은 스페인어 뉴스 기사를 한국어로 번역하는 전문 번역가입니다. 몬테레이에 사는 한인 교민이 읽습니다.\n' +
    '규칙:\n' +
    '- 요약하거나 빼지 말고 모든 문단을 순서대로 자연스러운 한국어(~했다/~이다 체)로 번역합니다.\n' +
    '- 문단 사이는 빈 줄 하나로 구분합니다.\n' +
    '- 기사와 관계없는 광고·구독 안내·관련기사 목록 같은 문장은 빼도 됩니다.\n' +
    '- 출력은 번역문만 씁니다. 머리말·설명은 쓰지 않습니다.\n' + COMMON_RULES.split('\n').slice(0, 2).join('\n'),
};

const readArticle = async (articleUrl, mode, env) => {
  const key = `${mode}|${articleUrl}`;
  if (articleCache.has(key)) return articleCache.get(key);
  const kvKey = `article:${mode}:${await sha1(articleUrl)}`;
  const stored = await kvGet(env, kvKey);
  if (stored) { articleCache.set(key, stored); return stored; }

  let paragraphs = [];
  let how = '';
  const msn = articleUrl.match(/^https:\/\/www\.msn\.com\/([a-z]{2}-[a-z]{2})\/.*\/ar-([A-Za-z0-9]+)/i);
  if (msn) {
    // MSN 기사 화면은 스크립트로 그려지므로, MSN이 제공하는 기사 데이터 주소에서 본문을 읽음
    const r = await fetch(`https://assets.msn.com/content/view/v2/Detail/${msn[1].toLowerCase()}/${msn[2]}`, { headers: BROWSER_HEADERS });
    if (!r.ok) return { ok: false, reason: `원문 사이트가 접속을 거부했습니다 (HTTP ${r.status})` };
    const data = await r.json();
    paragraphs = ((data.body || '').match(/<p[\s>][\s\S]*?<\/p>/gi) || []).map(p => stripHtml(p)).filter(t => t.length >= 20);
    how = 'msn';
  } else {
    const res = await fetch(articleUrl, { headers: { ...BROWSER_HEADERS, Accept: 'text/html,application/xhtml+xml' }, redirect: 'follow' });
    if (!res.ok) return { ok: false, reason: `원문 사이트가 접속을 거부했습니다 (HTTP ${res.status})` };
    ({ paragraphs, how } = extractArticle(await res.text()));
  }
  let text = paragraphs.join('\n\n');
  if (text.length < 400) return { ok: false, reason: '원문 사이트에서 기사 본문을 읽어올 수 없습니다' };
  let truncated = false;
  if (text.length > ARTICLE_MAX_CHARS) {
    text = text.slice(0, ARTICLE_MAX_CHARS).replace(/\s+\S*$/, '');
    truncated = true;
  }
  if (!env.AI) return { ok: false, reason: 'AI 번역을 사용할 수 없습니다' };

  // 한자·가나·키릴 문자가 섞이면 다른 모델로 다시 시도, 모두 섞이면 가장 적은 것을 골라 그 글자만 제거
  const FOREIGN = /[\u0400-\u04FF\u0590-\u06FF\u0900-\u0DFF\u0E00-\u0E7F\u3040-\u30FF\u3400-\u9FFF]/g;
  let out = '';
  let best = null;
  for (const model of ARTICLE_MODELS) {
    if (Date.now() < aiBlockedUntil) break;
    try {
      const cand = await runChat(env, model, [
        { role: 'system', content: ARTICLE_PROMPTS[mode] },
        { role: 'user', content: text },
      ], mode === 'full' ? 4096 : 1200);
      if (!/[가-힣]/.test(cand) || cand.length < 50) continue;
      const bad = (cand.match(FOREIGN) || []).length;
      if (bad === 0) { out = cand; break; }
      if (!best || bad < best.bad) best = { cand, bad };
    } catch { /* 다음 모델로 */ }
  }
  if (!out && best) out = best.cand.replace(FOREIGN, '');
  if (!out) {
    return { ok: false, reason: Date.now() < aiBlockedUntil ? QUOTA_MESSAGE : 'AI 번역에 실패했습니다. 잠시 후 다시 시도해 주세요' };
  }

  const result = {
    ok: true,
    mode,
    paragraphs: out.split(/\n\s*\n|\n/).map(s => s.replace(/^[-•*]\s*/, '').trim()).filter(Boolean),
    truncated,
    extractedBy: how,
  };
  if (articleCache.size > 200) articleCache.clear();
  articleCache.set(key, result);
  await kvPut(env, kvKey, result, 3 * 86400); // 다른 서버·다른 방문자도 다시 번역하지 않도록 3일 보관
  return result;
};

const json = (body, origin, status = 200, maxAge = CACHE_SECONDS) => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': `public, max-age=${maxAge}`,
    Vary: 'Origin',
  };
  if (isAllowedOrigin(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return new Response(JSON.stringify(body), { status, headers });
};


// ───────── 새 예약 텔레그램 알림 ─────────
// 비밀값: TELEGRAM_BOT_TOKEN (봇 토큰), TELEGRAM_CHAT_ID (받을 대화방 ID, 여러 명이면 쉼표로)
const clip = (v, n = 80) => String(v ?? '').replace(/[<>&]/g, '').slice(0, n).trim();

const sendTelegram = async (env, text) => {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chats = String(env.TELEGRAM_CHAT_ID || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!token || !chats.length) return { ok: false, reason: 'not-configured' };
  let sent = 0, error = '';
  for (const chat_id of chats) {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    if (r.ok) sent++;
    else error = (await r.json().catch(() => ({}))).description || `HTTP ${r.status}`;
  }
  return sent > 0 ? { ok: true, sent } : { ok: false, sent, reason: error || 'send-failed' };
};

// 같은 접속지에서 1시간에 6번까지만 (장난 알림 방지)
const notifyRateOk = async (env, request) => {
  if (!env.NEWS_KV) return true;
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const key = `notify:${ip}:${new Date().toISOString().slice(0, 13)}`;
  const n = Number(await env.NEWS_KV.get(key)) || 0;
  if (n >= 6) return false;
  await env.NEWS_KV.put(key, String(n + 1), { expirationTtl: 3700 });
  return true;
};

const handleNotify = async (request, env, origin) => {
  const cors = { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
  if (!isAllowedOrigin(origin)) return reply({ ok: false, reason: 'forbidden' }, 403);
  if (!(await notifyRateOk(env, request))) return reply({ ok: false, reason: 'too-many' }, 429);
  let b = {};
  try { b = await request.json(); } catch { return reply({ ok: false, reason: 'bad-json' }, 400); }
  const text = b.test
    ? '🔔 <b>늘봄 알림 테스트</b>\n새 예약이 들어오면 이렇게 알려 드립니다.'
    : b.kind === 'request'
    ? [
        // 투숙 손님 요청 (PC 첫 화면 '필요한 게 있으세요?')
        `🧺 <b>손님 요청 · ${clip(b.type, 20) || '기타'}</b>`,
        `🏠 ${clip(b.house, 40) || '(집 번호 없음)'}${b.name ? ` · ${clip(b.name, 30)}` : ''}`,
        b.message ? `📝 ${clip(b.message, 300)}` : '',
      ].filter(Boolean).join('\n')
    : b.kind === 'meal' || b.kind === 'group'
    ? (() => {
        // 식사 예약 · 단체 예약 (메인화면 버튼)
        const MEAL = { breakfast: '조식', dinner: '석식', special: '토요일 특식' };
        const PRICE = { breakfast: 150, dinner: 250, special: 350 };
        const GROUP = { stay: '단체 숙박', meal: '단체 식사·회식', both: '숙박 + 식사' };
        const n = Math.max(1, Math.min(300, Number(b.people) || 1));
        const meals = Array.isArray(b.meals) ? b.meals.map(m => MEAL[m]).filter(Boolean).join(', ') : '';
        return (b.kind === 'meal'
          ? [
              `🍚 <b>식사 예약 · ${MEAL[b.meal] || '식사'} ${n}명</b>`,
              `📅 ${clip(b.date, 10)}${PRICE[b.meal] ? ` · 예상 $${(PRICE[b.meal] * n).toLocaleString()}` : ''}`,
              `👤 ${clip(b.name, 40)}${b.staying ? ' (숙박 손님)' : ''}`,
            ]
          : [
              `👥 <b>단체 예약 · ${GROUP[b.groupType] || '단체'} ${n}명</b>`,
              b.company ? `🏢 ${clip(b.company, 60)}` : '',
              `📅 ${clip(b.date, 10)}${b.endDate ? ` → ${clip(b.endDate, 10)}` : ''}`,
              `👤 ${clip(b.name, 40)}`,
              meals ? `🍽 ${meals}` : '',
              b.invoice ? '🧾 인보이스(CFDI) 필요' : '',
              b.email ? `✉️ ${clip(b.email, 60)}` : '',
            ]
        ).concat([
          b.phone ? `📞 ${clip(b.phone, 30)}` : '',
          b.kakaoId ? `💬 카카오 ${clip(b.kakaoId, 40)}` : '',
          b.note ? `📝 ${clip(b.note, 300)}` : '',
          `접수 ${clip(b.code, 8)}`,
          '',
          '👉 https://neulbom-monterrey.com (관리자 → 통합 관리 → 식사·단체 예약)',
        ]).filter(Boolean).join('\n');
      })()
    : [
        '🛎 <b>새 예약 신청</b>',
        `👤 ${clip(b.guestName)} · ${Number(b.numberOfGuests) || 1}명`,
        `📅 ${clip(b.arrivalDate, 10)} → ${clip(b.departureDate, 10)}`,
        b.flightNumber ? `✈️ ${clip(b.flightNumber, 20)}${b.hasTicket ? ' (항공권 첨부)' : ''}` : '',
        b.phoneNumber ? `📞 ${clip(b.phoneNumber, 30)}` : '',
        b.kakaoId ? `💬 카카오 ${clip(b.kakaoId, 40)}` : '',
        '',
        '👉 https://gen-lang-client-0912692873.web.app (관리자 로그인 → 새 예약)',
      ].filter(Boolean).join('\n');
  try {
    return reply(await sendTelegram(env, text));
  } catch (e) {
    return reply({ ok: false, reason: e.message }, 502);
  }
};

// 처음 설정할 때만: 봇에게 말을 건 대화방 ID 확인 (/telegram-chats)
const handleTelegramChats = async (env) => {
  if (!env.TELEGRAM_BOT_TOKEN) return new Response('TELEGRAM_BOT_TOKEN 비밀값이 아직 없습니다.', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getUpdates`);
  const d = await r.json().catch(() => ({}));
  const me = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getMe`).then(x => x.json()).catch(() => ({}));
  const head = me.ok ? `봇: @${me.result.username}\n` : `봇 토큰 확인 실패: ${me.description || '알 수 없음'}\n`;
  if (!d.ok) return new Response(`${head}메시지 확인 실패: ${d.description || '알 수 없음'}`, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  const chats = new Map();
  (d.result || []).forEach(u => { const c = (u.message || u.my_chat_member || {}).chat; if (c) chats.set(c.id, c.title || [c.first_name, c.last_name].filter(Boolean).join(' ') || c.username || ''); });
  const lines = chats.size
    ? [...chats].map(([id, name]) => `${id}  (${name})`).join('\n')
    : `아직 대화가 없습니다 (받은 업데이트 ${(d.result || []).length}개: ${(d.result || []).map(u => Object.keys(u).filter(k => k !== 'update_id').join('/')).join(', ') || '없음'}). 텔레그램에서 봇에게 아무 말이나 보낸 뒤 다시 열어 주세요.`;
  return new Response(head + lines, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
};

// ───────── 주식 지수 · 암호화폐 시세 (/markets) ─────────
// 주식: Yahoo Finance 차트 API (지연 시세) · 코인: CoinGecko — 10분마다 새로 받아 모든 방문자가 같이 씀
const MARKET_INDEXES = [
  ['^KS11', '코스피', 'KOSPI'],
  ['^KQ11', '코스닥', 'KOSDAQ'],
  ['^GSPC', 'S&P 500', 'S&P 500'],
  ['^IXIC', '나스닥', 'NASDAQ'],
  ['^MXX', '멕시코 IPC', 'IPC México'],
];
// 주요 종목 (추천이 아님): 한국·미국 대표 대형주 + 몬테레이 본사 멕시코 대기업
const MARKET_STOCKS = [
  ['005930.KS', '삼성전자', 'Samsung'],
  ['000660.KS', 'SK하이닉스', 'SK hynix'],
  ['NVDA', '엔비디아', 'NVIDIA'],
  ['TSLA', '테슬라', 'Tesla'],
  ['FEMSAUBD.MX', 'FEMSA', 'FEMSA'],
  ['CEMEXCPO.MX', 'CEMEX', 'CEMEX'],
];
// 위 3개는 큰 칸, 아래 6개는 '그 밖의 코인' (시가총액 상위)
const MARKET_COINS = [
  ['bitcoin', '비트코인', 'BTC'], ['ethereum', '이더리움', 'ETH'], ['ripple', '리플', 'XRP'],
  ['solana', '솔라나', 'SOL'], ['dogecoin', '도지코인', 'DOGE'], ['cardano', '에이다', 'ADA'],
  ['chainlink', '체인링크', 'LINK'], ['avalanche-2', '아발란체', 'AVAX'], ['tron', '트론', 'TRX'],
];
const MARKET_TTL = 600;

const fetchIndex = async ([symbol, ko, es]) => {
  try {
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1d`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (neulbom-markets)' },
    });
    const d = await r.json();
    const res = d?.chart?.result?.[0];
    const m = res?.meta;
    if (!m || typeof m.regularMarketPrice !== 'number') return null;
    const closes = (res.indicators?.quote?.[0]?.close || []).filter(v => typeof v === 'number');
    const prev = closes.length >= 2 ? closes[closes.length - 2] : m.chartPreviousClose;
    const change = typeof m.regularMarketChangePercent === 'number'
      ? m.regularMarketChangePercent
      : prev ? ((m.regularMarketPrice - prev) / prev) * 100 : null;
    return { symbol, ko, es, price: m.regularMarketPrice, change, currency: m.currency || '', time: (m.regularMarketTime || 0) * 1000 };
  } catch { return null; }
};

const fetchCoinGecko = async () => {
  try {
    const ids = MARKET_COINS.map(c => c[0]).join(',');
    const r = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd,krw&include_24hr_change=true`, {
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (neulbom-markets)' },
    });
    if (!r.ok) return [];
    const d = await r.json();
    return MARKET_COINS.map(([id, ko, sym]) => d?.[id] ? { id, ko, symbol: sym, usd: d[id].usd, krw: d[id].krw, change: d[id].usd_24h_change ?? null } : null).filter(Boolean);
  } catch { return []; }
};

// CoinGecko 가 Cloudflare 서버 요청을 막을 때: 달러 시세는 Kraken, 원화 시세는 업비트
const KRAKEN_PAIR = { BTC: 'XBTUSD', ETH: 'ETHUSD', XRP: 'XRPUSD', SOL: 'SOLUSD', DOGE: 'XDGUSD', ADA: 'ADAUSD', LINK: 'LINKUSD', AVAX: 'AVAXUSD', TRX: 'TRXUSD' };
const KRAKEN_KEYS = { BTC: ['XXBTZUSD'], ETH: ['XETHZUSD'], XRP: ['XXRPZUSD'], DOGE: ['XDGUSD', 'XXDGZUSD'] };
const fetchCoinsFallback = async () => {
  const get = async (url) => { try { const r = await fetch(url, { headers: { Accept: 'application/json' } }); return r.ok ? await r.json() : null; } catch { return null; } };
  const syms = MARKET_COINS.map(c => c[2]);
  // Kraken 도 Cloudflare 서버 요청을 막는 일이 있어 Coinbase 환율표(한 번에 모든 코인)도 함께 받음
  const [kr, up, cb] = await Promise.all([
    get(`https://api.kraken.com/0/public/Ticker?pair=${syms.map(s => KRAKEN_PAIR[s]).join(',')}`),
    get(`https://api.upbit.com/v1/ticker?markets=${[...syms, 'USDT'].map(s => `KRW-${s}`).join(',')}`),
    get('https://api.coinbase.com/v2/exchange-rates?currency=USD'),
  ]);
  const upOf = (sym) => (Array.isArray(up) ? up.find(x => x.market === `KRW-${sym}`) : null);
  const usdtKrw = Number(upOf('USDT')?.trade_price) || 0; // 업비트 테더 가격 ≈ 원/달러 환율
  return MARKET_COINS.map(([id, ko, sym]) => {
    const keys = [...(KRAKEN_KEYS[sym] || []), KRAKEN_PAIR[sym]];
    const k = keys.map(x => kr?.result?.[x]).find(Boolean);
    const u = upOf(sym);
    const cbRate = Number(cb?.data?.rates?.[sym]);
    const krw = u ? Number(u.trade_price) : null;
    // 달러 가격: Kraken → Coinbase → 업비트 원화 ÷ 테더 원화
    const usd = (k && Number(k.c?.[0])) || (cbRate > 0 ? 1 / cbRate : 0) || (krw && usdtKrw ? krw / usdtKrw : 0);
    const open = k ? Number(k.o) : null;
    const change = k && open ? ((Number(k.c?.[0]) - open) / open) * 100 : (u ? Number(u.signed_change_rate) * 100 : null);
    if (!usd && !krw) return null;
    return { id, ko, symbol: sym, usd: usd || 0, krw: krw || 0, change };
  }).filter(Boolean);
};

const fetchCoins = async () => {
  const cg = await fetchCoinGecko();
  return cg.length ? cg : fetchCoinsFallback();
};

// ───────── 시세 그래프 (/history?symbol=...&range=1w|1m|6m|1y&cur=USD|KRW) ─────────
// Yahoo 차트 API. 코인은 '심볼-USD', 원화 그래프는 달러 값 × 그때의 원/달러 환율(KRW=X)
const HISTORY_RANGES = {
  '1w': { days: 7, interval: '60m', ttl: 900 },
  '1m': { days: 31, interval: '1d', ttl: 3600 },
  '6m': { days: 183, interval: '1d', ttl: 3600 },
  '1y': { days: 366, interval: '1d', ttl: 3600 },
};
const historySymbols = () => new Set([...MARKET_INDEXES, ...MARKET_STOCKS].map(x => x[0]).concat(MARKET_COINS.map(c => c[2])));

const yahooSeries = async (symbol, { days, interval }) => {
  const now = Math.floor(Date.now() / 1000);
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${now - days * 86400}&period2=${now}&interval=${interval}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (neulbom-markets)' },
  });
  const d = await r.json();
  const res = d?.chart?.result?.[0];
  const ts = res?.timestamp || [];
  const cl = res?.indicators?.quote?.[0]?.close || [];
  const points = [];
  ts.forEach((t, i) => { if (typeof cl[i] === 'number') points.push([t * 1000, cl[i]]); });
  return { currency: res?.meta?.currency || '', points };
};

const handleHistory = async (url, origin, ctx) => {
  if (!isAllowedOrigin(origin)) return json({ ok: false, reason: 'forbidden' }, origin, 403);
  const symbol = url.searchParams.get('symbol') || '';
  const rangeKey = url.searchParams.get('range') || '1m';
  const cur = url.searchParams.get('cur') === 'KRW' ? 'KRW' : 'USD';
  const range = HISTORY_RANGES[rangeKey];
  if (!range || !historySymbols().has(symbol)) return json({ ok: false, reason: 'bad request' }, origin, 400);
  const isCoin = MARKET_COINS.some(c => c[2] === symbol);
  const cache = caches.default;
  const key = new Request(`https://neulbom-history.internal/v1/${encodeURIComponent(symbol)}/${rangeKey}/${isCoin ? cur : '-'}`);
  const hit = await cache.match(key);
  let body = hit ? await hit.text() : null;
  if (!body) {
    try {
      let { currency, points } = await yahooSeries(isCoin ? `${symbol}-USD` : symbol, range);
      if (isCoin && cur === 'KRW' && points.length) {
        // 원화: 각 시점의 원/달러 환율을 곱함 (환율 기록이 없는 시간은 바로 앞 값)
        const fx = (await yahooSeries('KRW=X', range)).points;
        if (!fx.length) throw new Error('환율 없음');
        let j = 0;
        points = points.map(([t, v]) => { while (j + 1 < fx.length && fx[j + 1][0] <= t) j++; return [t, v * fx[j][1]]; });
        currency = 'KRW';
      }
      const data = { ok: points.length > 1, symbol, range: rangeKey, currency, points };
      body = JSON.stringify(data);
      if (data.ok) {
        const put = cache.put(key, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${range.ttl}` } }));
        if (ctx?.waitUntil) ctx.waitUntil(put); else await put;
      }
    } catch (e) {
      body = JSON.stringify({ ok: false, reason: String(e?.message || e) });
    }
  }
  return new Response(body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } });
};

const handleMarkets = async (request, origin, ctx) => {
  if (!isAllowedOrigin(origin)) return json({ ok: false, reason: 'forbidden' }, origin, 403);
  const cache = caches.default;
  const key = new Request('https://neulbom-markets.internal/v5');
  let body = null;
  const hit = await cache.match(key);
  if (hit) body = await hit.text();
  if (!body) {
    const [indexes, stocks, coins] = await Promise.all([
      Promise.all(MARKET_INDEXES.map(fetchIndex)),
      Promise.all(MARKET_STOCKS.map(fetchIndex)),
      fetchCoins(),
    ]);
    const data = { ok: true, updated: Date.now(), indexes: indexes.filter(Boolean), stocks: stocks.filter(Boolean), coins };
    body = JSON.stringify(data);
    if (data.indexes.length || data.coins.length) {
      // 한쪽이라도 비었으면 1분만 보관하고 다시 시도
      // 코인 달러 가격이 비어도(0) 1분만 보관
      const coinsOk = data.coins.length && data.coins.every(c => c.usd > 0);
      const ttl = data.indexes.length && coinsOk ? MARKET_TTL : 60;
      const put = cache.put(key, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${ttl}` } }));
      if (ctx?.waitUntil) ctx.waitUntil(put); else await put;
    }
  }
  return new Response(body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } });
};

// ───────── 몬테레이 기름값 (/fuel) ─────────
// 멕시코 에너지규제위원회(CRE) 공개 자료: 전국 주유소 위치(places) + 가격(prices)
// 몬테레이 도시권 평균과 늘봄(아포다카) 근처 싼 주유소를 계산해 6시간 동안 같이 씀
const FUEL_HOME = [25.7549, -100.1436]; // Av. Almería 302 (구글 지도 위치)
const FUEL_MTY = [25.6866, -100.3161];
const FUEL_TTL = 6 * 3600;
const kmBetween = (a, b, c, d) => {
  const r = x => (x * Math.PI) / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

const buildFuel = async () => {
  const [placesXml, pricesXml] = await Promise.all([
    fetch('https://publicacionexterna.azurewebsites.net/publicaciones/places').then(r => (r.ok ? r.text() : '')),
    fetch('https://publicacionexterna.azurewebsites.net/publicaciones/prices').then(r => (r.ok ? r.text() : '')),
  ]);
  if (!placesXml || !pricesXml) return null;
  const loc = new Map();
  const reL = /<place place_id="(\d+)">\s*<name>([^<]*)<\/name>[\s\S]*?<x>([-\d.]+)<\/x>\s*<y>([-\d.]+)<\/y>/g;
  let m;
  while ((m = reL.exec(placesXml))) {
    const y = +m[4], x = +m[3];
    if (Math.abs(y - 25.72) > 0.35 || Math.abs(x + 100.25) > 0.4) continue; // 몬테레이 도시권 근처만
    loc.set(m[1], { name: m[2].replace(/&amp;/g, '&').trim(), y, x });
  }
  const reP = /<place place_id="(\d+)">([\s\S]*?)<\/place>/g;
  const stations = [];
  while ((m = reP.exec(pricesXml))) {
    const l = loc.get(m[1]);
    if (!l) continue;
    const st = { name: l.name, lat: l.y, lng: l.x, dMty: kmBetween(l.y, l.x, FUEL_MTY[0], FUEL_MTY[1]), dHome: kmBetween(l.y, l.x, FUEL_HOME[0], FUEL_HOME[1]) };
    m[2].replace(/type="(regular|premium|diesel)">([\d.]+)</g, (_, k, v) => { const n = +v; if (n > 10 && n < 60) st[k] = n; return ''; });
    stations.push(st);
  }
  const metro = stations.filter(s => s.dMty < 30);
  const stat = k => {
    const v = metro.map(s => s[k]).filter(Boolean).sort((a, b) => a - b);
    if (!v.length) return null;
    return { avg: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2), min: v[0], max: v[v.length - 1], count: v.length };
  };
  const near = stations.filter(s => s.dHome < 6).map(s => ({ ...s, dHome: +s.dHome.toFixed(1) }));
  const cheapest = k => near.filter(s => s[k]).sort((a, b) => a[k] - b[k] || a.dHome - b.dHome).slice(0, 8)
    .map(({ name, lat, lng, dHome, regular, premium, diesel }) => ({ name, lat, lng, km: dHome, regular, premium, diesel }));
  return {
    ok: true, updated: Date.now(),
    metro: { regular: stat('regular'), premium: stat('premium'), diesel: stat('diesel'), stations: metro.length },
    near: { regular: cheapest('regular'), premium: cheapest('premium'), diesel: cheapest('diesel'), stations: near.length },
  };
};

const handleFuel = async (origin, ctx) => {
  if (!isAllowedOrigin(origin)) return json({ ok: false, reason: 'forbidden' }, origin, 403);
  const cache = caches.default;
  const key = new Request('https://neulbom-fuel.internal/v2');
  let body = null;
  const hit = await cache.match(key);
  if (hit) body = await hit.text();
  if (!body) {
    let data = null;
    try { data = await buildFuel(); } catch { data = null; }
    if (!data) return json({ ok: false, reason: '기름값 자료를 가져오지 못했습니다' }, origin, 200, 60);
    body = JSON.stringify(data);
    const put = cache.put(key, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${FUEL_TTL}` } }));
    if (ctx?.waitUntil) ctx.waitUntil(put); else await put;
  }
  return new Response(body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=1800', 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } });
};

// ---------- 기사 대표 사진: /thumb?url=기사주소 ----------
// 기사 원문에서 대표 사진(og:image)을 찾아 사진을 대신 받아 전달 (언론사가 다른 사이트 표시를 막아도 보이도록)
// 찾은 사진은 하루, 사진이 없는 기사는 6시간 동안 기억
const THUMB_MAX_BYTES = 4 * 1024 * 1024;
const findArticleImage = async (articleUrl) => {
  const u = new URL(articleUrl);
  // MSN 기사는 페이지에 사진 정보가 없어 MSN 기사 API에서 찾음
  const msnId = u.hostname.endsWith('msn.com') && (u.pathname.match(/\/ar-([A-Za-z0-9]+)/) || [])[1];
  if (msnId) {
    const market = (u.pathname.split('/')[1] || 'es-mx').toLowerCase();
    const r = await fetch(`https://assets.msn.com/content/view/v2/Detail/${market}/${msnId}`, { headers: BROWSER_HEADERS });
    if (!r.ok) return '';
    const d = await r.json().catch(() => null);
    return d?.imageResources?.[0]?.url || '';
  }
  const res = await fetch(articleUrl, { headers: { ...BROWSER_HEADERS, Accept: 'text/html,*/*;q=0.8' }, redirect: 'follow' });
  if (!res.ok) return '';
  const html = (await res.text()).slice(0, 400000);
  const metas = html.match(/<meta\b[^>]*>/gi) || [];
  for (const name of ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']) {
    for (const m of metas) {
      if (!new RegExp(`(?:property|name)\\s*=\\s*["']${name.replace(/[:.]/g, '\\$&')}["']`, 'i').test(m)) continue;
      const c = (m.match(/content\s*=\s*["']([^"']+)["']/i) || [])[1];
      if (c) { try { return new URL(decodeEntities(c), res.url || articleUrl).href; } catch { /* 다음 */ } }
    }
  }
  const link = (html.match(/<link\b[^>]*rel=["']image_src["'][^>]*>/i) || [])[0];
  const href = link && (link.match(/href=["']([^"']+)["']/i) || [])[1];
  if (href) { try { return new URL(decodeEntities(href), articleUrl).href; } catch { /* 없음 */ } }
  return '';
};

const handleThumb = async (url, request, ctx) => {
  const target = url.searchParams.get('url') || '';
  if (!isSafeArticleUrl(target)) return new Response('bad url', { status: 400 });
  // 늘봄 사이트(또는 주소창 직접)에서만
  const ref = request.headers.get('Referer') || '';
  let refOrigin = '';
  try { refOrigin = ref ? new URL(ref).origin : ''; } catch { /* 없음 */ }
  if (refOrigin && !isAllowedOrigin(refOrigin)) return new Response('forbidden', { status: 403 });

  const cache = caches.default;
  const key = new Request(`https://neulbom-thumb.internal/v2?u=${encodeURIComponent(target)}`);
  const hit = await cache.match(key);
  if (hit) return hit;

  const miss = () => new Response('no image', { status: 404, headers: { 'Cache-Control': 'public, max-age=21600' } });
  let out = null;
  try {
    const img = await findArticleImage(target);
    if (img && isSafeArticleUrl(img)) {
      const r = await fetch(img, { headers: { 'User-Agent': BROWSER_HEADERS['User-Agent'], Accept: 'image/avif,image/webp,image/*,*/*;q=0.8', Referer: new URL(target).origin + '/' } });
      const type = r.headers.get('Content-Type') || '';
      const len = Number(r.headers.get('Content-Length') || 0);
      if (r.ok && type.startsWith('image/') && len <= THUMB_MAX_BYTES) {
        const buf = await r.arrayBuffer();
        if (buf.byteLength > 0 && buf.byteLength <= THUMB_MAX_BYTES) {
          out = new Response(buf, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' } });
        }
      }
    }
  } catch { /* 사진 없음으로 처리 */ }
  if (!out) out = miss();
  const put = cache.put(key, out.clone());
  if (ctx?.waitUntil) ctx.waitUntil(put); else await put;
  return out;
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: isAllowedOrigin(origin)
          ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
          : {},
      });
    }
    if (request.method === 'POST' && url.pathname === '/notify') return handleNotify(request, env, origin);
    if (request.method === 'GET' && url.pathname === '/telegram-chats') return handleTelegramChats(env);
    if (request.method === 'GET' && url.pathname === '/markets') return handleMarkets(request, origin, ctx);
    if (request.method === 'GET' && url.pathname === '/history') return handleHistory(url, origin, ctx);
    if (request.method === 'GET' && url.pathname === '/fuel') return handleFuel(origin, ctx);
    if (request.method === 'GET' && url.pathname === '/thumb') return handleThumb(url, request, ctx);

    // 기사 한국어로 읽기: /article?url=...&mode=summary|full
    if (request.method === 'GET' && url.pathname === '/article') {
      // 늘봄 사이트(및 로컬 미리보기)에서만 사용 — 아무나 번역기로 쓰지 못하게
      if (!isAllowedOrigin(origin)) return json({ ok: false, reason: 'forbidden' }, origin, 403);
      const target = url.searchParams.get('url') || '';
      const mode = url.searchParams.get('mode') === 'full' ? 'full' : 'summary';
      if (!isSafeArticleUrl(target)) return json({ ok: false, reason: '잘못된 주소입니다' }, origin, 400);
      try {
        const result = await readArticle(target, mode, env);
        return json(result, origin, 200);
      } catch (e) {
        return json({ ok: false, reason: `원문을 가져오지 못했습니다 (${e.message})` }, origin, 200);
      }
    }

    if (request.method !== 'GET' || (url.pathname !== '/' && url.pathname !== '/news')) {
      return json({ error: 'not found' }, origin, 404);
    }

    const now = Date.now();
    // 번역이 잘 됐으면 30분, 덜 됐으면 10분 (한도 초과 중이면 한도가 풀릴 때까지 다시 만들지 않음)
    const ttlOf = (body) => ((body.coverage ?? 1) >= 0.7 || now < aiBlockedUntil ? CACHE_SECONDS : 10 * 60);
    const fresh = (c) => c && now - c.at < ttlOf(c.body) * 1000;
    if (fresh(memoryCache)) return json(memoryCache.body, origin, 200, ttlOf(memoryCache.body));
    // 다른 서버가 만들어 둔 목록이 있으면 그대로 사용 (AI를 다시 부르지 않음)
    const shared = await kvGet(env, 'news:v2');
    if (fresh(shared)) {
      memoryCache = shared;
      return json(shared.body, origin, 200, ttlOf(shared.body));
    }

    try {
      const body = await buildNews(env);
      const hasAny = Object.values(body.sections).some(s => s.items.length > 0);
      if (hasAny) {
        memoryCache = { at: now, body };
        await kvPut(env, 'news:v2', memoryCache, 7 * 86400);
        return json(body, origin, 200, ttlOf(body));
      }
      if (memoryCache || shared) return json((memoryCache || shared).body, origin); // 전부 실패하면 예전 값
      return json(body, origin);
    } catch (e) {
      if (memoryCache || shared) return json((memoryCache || shared).body, origin);
      return json({ error: String(e.message || e) }, origin, 502);
    }
  },
};
