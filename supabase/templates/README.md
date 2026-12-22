# Modelos dos e-mails de acesso (Supabase Auth)

Cópia dos modelos colados no painel do Supabase (Authentication > Emails > Templates).
O site não lê estes arquivos: se mudar aqui, cole de novo no painel.

| Modelo no painel | Assunto | Arquivo |
| --- | --- | --- |
| Magic link or OTP | Seu acesso à Palavra Guardada | acesso-magic-link.html |
| Confirm sign up | Confirme seu e-mail na Palavra Guardada | acesso-confirmar-cadastro.html |

O botão leva a https://palavraguardada.app.br/confirmar?token_hash=...&type=email, que entra em qualquer aparelho.
O código ({{ .Token }}) é digitado na tela de entrar.
