# Escala — telas do sistema da Larissa ligadas à nossa API

- `fonte/`: código das telas do sistema da Larissa (03/12/2026). Mudanças nossas estão marcadas com `ADAPTADO`.
- `adaptador.js`: oferece às telas a mesma interface do banco do artefato do Claude (`claude.use('db')`),
  mas lendo e gravando pela API (`/api/v2`) com o login do Hub.
- `tema.css`: cores e fonte do Hub, menu em barra no topo, ajustes de layout.
- `lib/`: bibliotecas de exportação (Excel e PDF), servidas junto com o site.
- `montar.mjs`: monta `dist/` (é o `npm run build`). Variáveis: `VITE_API_URL`, `VITE_HUB_ORIGENS`;
  na prévia, `ESCALA_LOGIN_TESTE=1` + `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` ligam o login de teste fora do Hub.

O app React antigo continua em `src/` (`npm run build:react-antigo`) até a virada.
