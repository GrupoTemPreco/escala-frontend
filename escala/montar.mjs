// Monta a Escala (telas do sistema da Larissa + adaptador da nossa API) em dist/.
// Mesma ordem de arquivos do build.py dela. Uso: node escala/montar.mjs
// Variáveis (Vercel ou .env): VITE_API_URL (ex.: https://escala-backend.vercel.app/api), VITE_HUB_ORIGENS.
// ESCALA_TOKEN_DEV só para teste local (nunca configurar na Vercel).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.join(aqui, '..');
const dist = path.join(raiz, 'dist');

// .env local (opcional), sem sobrescrever o que já veio do ambiente
for (const f of ['.env.local', '.env']) {
  const p = path.join(raiz, f);
  if (!fs.existsSync(p)) continue;
  for (const l of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const api = process.env.VITE_API_URL;
if (!api) { console.error('Falta VITE_API_URL (endereço da API, terminando em /api).'); process.exit(1); }
const config = {
  api,
  hubOrigens: (process.env.VITE_HUB_ORIGENS || 'https://hub-tempreco.vercel.app').split(',').map((s) => s.trim()).filter(Boolean),
  ...(process.env.ESCALA_TOKEN_DEV ? { tokenDev: process.env.ESCALA_TOKEN_DEV } : {}),
  // login de teste fora do Hub: ligar SÓ na prévia (ESCALA_LOGIN_TESTE=1), nunca em produção
  ...(process.env.ESCALA_LOGIN_TESTE === '1' && process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY
    ? { loginTeste: { url: process.env.VITE_SUPABASE_URL.replace(/\/$/, ''), chave: process.env.VITE_SUPABASE_ANON_KEY } } : {}),
};

const ler = (f) => fs.readFileSync(path.join(aqui, f), 'utf8');
const css = ler('fonte/style.css') + '\n' + (fs.existsSync(path.join(aqui, 'tema.css')) ? ler('tema.css') : '');
const js = ['ui-base.js', 'ui-cadastros.js', 'ui-operacao.js', 'ui-controle.js', 'ui-export.js', 'ui-escalas.js', 'ui-main.js'].map((f) => ler('fonte/' + f)).join('\n');
const core = ler('fonte/core.js');
const adaptador = ler('adaptador.js');
const assistente = ler('assistente.js');
const seguro = (s) => s.replace(/<\/script/gi, '<\\/script');

const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gestão de Escalas</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>${css}</style>
<script>new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true})</script>
</head><body>
<div class="app"><nav class="side" id="nav" aria-label="Módulos"></nav><main id="main"></main></div><div id="toast" role="status" aria-live="polite"></div>
<script>window.ESCALA_CONFIG=${JSON.stringify(config)};</script>
<script>${seguro(adaptador)}</script>
<script>${seguro(core)}</script>
<script>{
${seguro(js)}
${seguro(assistente)}
}</script>
</body></html>`;

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, 'lib'), { recursive: true });
fs.writeFileSync(path.join(dist, 'index.html'), html);
for (const f of fs.readdirSync(path.join(aqui, 'lib'))) fs.copyFileSync(path.join(aqui, 'lib', f), path.join(dist, 'lib', f));
console.log(`dist/index.html (${(html.length / 1024).toFixed(0)} KB) e dist/lib montados. API: ${api}`);
