export function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
  });
  res.end(body);
}

export function sendError(res, statusCode, code, message, details) {
  sendJson(res, statusCode, {
    error: {
      code,
      message,
      ...(details ? { details } : {})
    }
  });
}

export async function parseJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    return {};
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('INVALID_JSON');
  }
}

export function paginate(items, pageRaw, pageSizeRaw, maxPageSize = 50) {
  const page = Number.parseInt(pageRaw, 10) || 1;
  const pageSize = Math.min(Number.parseInt(pageSizeRaw, 10) || 10, maxPageSize);
  const start = (page - 1) * pageSize;
  const pagedItems = items.slice(start, start + pageSize);
  return {
    items: pagedItems,
    pagination: {
      page,
      pageSize,
      totalItems: items.length,
      totalPages: Math.max(1, Math.ceil(items.length / pageSize))
    }
  };
}

export function normalizeText(input) {
  return String(input || '')
    .toLowerCase()
    .trim();
}

function levenshteinDistance(a, b) {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp = Array.from({ length: rows }, () => Array(cols).fill(0));

  for (let i = 0; i < rows; i += 1) {
    dp[i][0] = i;
  }
  for (let j = 0; j < cols; j += 1) {
    dp[0][j] = j;
  }

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }

  return dp[a.length][b.length];
}

function isSubsequence(needle, haystack) {
  let i = 0;
  let j = 0;
  while (i < needle.length && j < haystack.length) {
    if (needle[i] === haystack[j]) {
      i += 1;
    }
    j += 1;
  }
  return i === needle.length;
}

export function fuzzyScore(queryRaw, textRaw) {
  const query = normalizeText(queryRaw);
  const text = normalizeText(textRaw);

  if (!query) {
    return 1;
  }
  if (!text) {
    return 0;
  }
  if (text.includes(query)) {
    return 1;
  }
  if (isSubsequence(query, text)) {
    return 0.88;
  }

  const queryTokens = query.split(/\s+/).filter(Boolean);
  const targetTokens = text.split(/[^a-z0-9]+/).filter(Boolean);
  if (queryTokens.length === 0 || targetTokens.length === 0) {
    return 0;
  }

  let total = 0;
  for (const queryToken of queryTokens) {
    let best = 0;

    for (const targetToken of targetTokens) {
      if (targetToken.includes(queryToken)) {
        best = Math.max(best, 0.95);
        continue;
      }

      const distance = levenshteinDistance(queryToken, targetToken);
      const maxLen = Math.max(queryToken.length, targetToken.length) || 1;
      const score = 1 - distance / maxLen;
      if (score > best) {
        best = score;
      }
    }

    total += best;
  }

  return total / queryTokens.length;
}
