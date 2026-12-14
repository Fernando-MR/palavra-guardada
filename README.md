# Palavra Guardada

Entregamos sua mensagem por você. Beta fechado do serviço que guarda mensagens e as entrega a quem a pessoa ama
depois da sua partida.

## O que já existe

- Página inicial com "Como funciona", avisos, perguntas frequentes e formulário "Pedir convite" (grava em
  `beta_requests`, com campo anti-spam invisível).
- Login sem senha por link no e-mail (`/entrar`).
- Primeiro acesso (`/boas-vindas`): nome, telefone e aceite dos termos do beta.
- Painel (`/painel`), Guardião (`/guardiao`), editor de mensagem (`/mensagem/nova`, `/mensagem/:id`) com negrito,
  itálico e sublinhado, limite de 10.000 caracteres, até 3 mensagens, e configurações com exclusão de conta
  (`/configuracoes`).
- Banco no Supabase com regras de acesso (RLS): cada pessoa só vê e altera os próprios dados. As tabelas do
  protocolo (casos, entregas, e-mails, auditoria) só são acessíveis pelo servidor.

## Rodar no computador

```sh
npm install
npm run dev
```

Testes: `npm test`. Build de produção: `npm run build` (gera a pasta `dist/`).

## Publicar (grátis)

Qualquer hospedagem de site estático serve. Comando de build `npm run build`, pasta de saída `dist`.
Depois de publicar, no Supabase em Authentication → URL Configuration, coloque o endereço do site em
**Site URL** e em **Redirect URLs** (por exemplo `https://seu-site/**`), para o link do login voltar ao site certo.

## E-mails de login

O envio padrão do Supabase serve para testes com o seu próprio e-mail e tem limite baixo por hora. Para convidados,
configure o Resend como SMTP em Authentication → Emails → SMTP Settings.

## Supabase grátis pausando

O workflow `.github/workflows/keepalive.yml` faz uma consulta leve a cada 3 dias para o banco não pausar durante o
beta. Em repositórios públicos, o GitHub desliga tarefas agendadas depois de 60 dias sem nenhum commit; se isso
acontecer, reative em Actions → "Manter Supabase acordado" → Enable workflow.
