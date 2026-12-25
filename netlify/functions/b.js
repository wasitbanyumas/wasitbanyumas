const SITE = 'https://wasitbanyumas2.netlify.app';
const SHEET_ID = '1arFGneerCkOB-jYsWC-sMU_oYmh57UzSaVGFSpB2Vh4';
const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?w=1200';

function slug(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function imageSource(value) {
  const photo = value.trim();
  const url = URL.parse(photo);
  const driveId = url?.origin === 'https://drive.google.com'
    ? url.pathname.match(/\/d\/([-\w]+)(?:\/|$)/)?.[1] || url.searchParams.get('id')
    : photo;

  if (/^[-\w]{25,}$/.test(driveId || '')) {
    return 'https://drive.google.com/thumbnail?id=' + driveId + '&sz=w1200';
  }
  return DEFAULT_IMAGE;
}

async function articleImage(photo) {
  const response = await fetch(imageSource(photo), { signal: AbortSignal.timeout(8000) });
  const contentType = response.headers.get('content-type') || '';
  if (!response.ok || !/^image\/(jpeg|png|webp|gif|avif)(;|$)/i.test(contentType)) {
    return new Response('Foto berita tidak tersedia', { status: 502 });
  }

  return new Response(response.body, { headers: { 'Content-Type': contentType } });
}

export default async function handler(request) {
  const requestUrl = new URL(request.url);
  const route = requestUrl.pathname.match(/^\/(?:b|\.netlify\/functions\/b)\/([^/]+)(\/og-image)?\/?$/);
  const isImage = Boolean(route?.[2]);
  const articleSlug = route?.[1] ?? requestUrl.searchParams.get('slug') ?? '';
  const missingArticle = () => isImage
    ? new Response('Berita tidak ditemukan', { status: 404 })
    : new Response(null, { status: 302, headers: { Location: '/' } });

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(articleSlug)) return missingArticle();

  const sheet = await fetch(
    'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/gviz/tq?tqx=out:json&sheet=Berita',
    { signal: AbortSignal.timeout(8000) },
  );
  if (!sheet.ok) return new Response('Berita tidak tersedia', { status: 502 });

  const text = await sheet.text();
  const data = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  if (!data.table) return new Response('Berita tidak tersedia', { status: 502 });

  const rows = data.table.rows.map(row => (row.c || []).map(cell => String(cell?.f || cell?.v || '')));
  const article = rows.findLast(row => slug(row[1] || '') === articleSlug);
  if (!article) return missingArticle();
  if (isImage) return articleImage(article[3] || '');

  const title = escapeHtml(article[1]);
  const summary = escapeHtml((article[2] || '').slice(0, 150));
  const articleUrl = SITE + '/b/' + articleSlug;
  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${summary}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${articleUrl}">
  <meta property="og:image" content="${articleUrl}/og-image">
  <meta name="twitter:card" content="summary_large_image">
</head>
<body><script>location.replace("/#berita-${articleSlug}")</script></body>
</html>`;

  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
