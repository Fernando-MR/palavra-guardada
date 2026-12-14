# Palavra Guardada · notas para quem mexer no código

- Site estático: Vite + React + React Router + Tailwind. `npm run build` gera `dist/`, que pode ser publicado em
  qualquer hospedagem estática (Cloudflare Pages, Netlify, Vercel). `public/_redirects` e `vercel.json` fazem as
  rotas funcionarem ao recarregar a página.
- Banco e login: Supabase do próprio dono (projeto `efntgovdsqqxhomhckxr`). O histórico do banco está em
  `supabase/migrations/`. Toda mudança de banco entra como uma nova migration nessa pasta.
- O site usa só a chave pública (publishable). A service role key nunca entra no repositório nem no navegador.
- Nunca registre o conteúdo das mensagens em console, logs ou analytics.
- O HTML das mensagens passa pelo DOMPurify (só p, br, strong, b, em, i, u) antes de salvar e antes de exibir.
- Fora do escopo por enquanto: pagamento, e-mails do fluxo e tarefas agendadas (etapa 3C).
