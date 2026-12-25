exports.handler = async (event) => {
  const slugCari = (event.queryStringParameters || {}).slug || '';
  const ID = '1arFGneerCkOB-jYsWC-sMU_oYmh57UzSaVGFSpB2Vh4';
  const res = await fetch('https://docs.google.com/spreadsheets/d/' + ID + '/gviz/tq?tqx=out:json&sheet=Berita');
  const teks = await res.text();
  const json = JSON.parse(teks.substring(teks.indexOf('{'), teks.lastIndexOf('}') + 1));
  const rows = json.table.rows.map(r => (r.c || []).map(x => x ? String(x.f || x.v || '') : ''));
  const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const b = rows.find(c => slug(c[1] || '') === slugCari);
  if (!b) return { statusCode: 302, headers: { Location: '/' } };
  const idFoto = ((b[3] || '').match(/[-\w]{25,}/) || [])[0];
  const foto = idFoto ? 'https://drive.google.com/thumbnail?id=' + idFoto + '&sz=w1200' : 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?w=1200';
  const judul = esc(b[1]);
  const ringkas = esc((b[2] || '').slice(0, 150));
  const url = 'https://wasitbanyumas.netlify.app/b/' + slugCari;
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'text/html' },
    body: '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>' + judul + '</title>' +
      '<meta property="og:title" content="' + judul + '">' +
      '<meta property="og:description" content="' + ringkas + '">' +
      '<meta property="og:type" content="article">' +
      '<meta property="og:url" content="' + url + '">' +
      '<meta property="og:image" content="' + foto + '">' +
      '<meta name="twitter:card" content="summary_large_image"></head>' +
      '<body><script>location.replace("/#berita-' + slugCari + '")<\/script></body></html>'
  };
};