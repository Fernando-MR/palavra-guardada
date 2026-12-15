# Administração do beta (Palavra Guardada)

Tudo aqui roda no **SQL Editor** do Supabase (projeto Palavra Guardada).

## Como o fluxo anda sozinho

A cada 10 minutos o banco roda `flow_tick()`:

1. **Check-in:** passado o intervalo escolhido (3, 6 ou 12 meses desde o último sinal de vida), envia "está tudo bem?".
2. **Lembretes:** 7 e 14 dias depois, se não houver resposta.
3. **Verificação:** 21 dias depois do check-in, abre um caso e escreve ao cliente e ao Guardião. Repete a cada 14 dias, até 3 tentativas; depois **pausa o caso** para você olhar. Nada é entregue só por falta de resposta.
4. **"Faleceu" do Guardião:** pede a certidão por e-mail (a pessoa responde com o arquivo). Lembretes em 7, 15 e 30 dias; aos 37 dias sem certidão, o caso pausa.
5. **Você valida a certidão** (abaixo). Começa o prazo de segurança de 7 dias, com o aviso "Estou vivo" ao cliente e ao Guardião.
6. **Entrega:** no fim do prazo, cada destinatário recebe o link pessoal (vale 90 dias) e o Guardião recebe o aviso final. Depois dos 90 dias as mensagens são apagadas.

Login no site, salvar uma mensagem ou qualquer botão "Estou bem"/"Estou vivo" cancela o processo, até o momento da entrega.

A cada 5 minutos, a função `send-emails` envia o que está na fila pelo Resend.

## Consultas úteis

Casos em andamento:
```sql
select c.id, c.status, c.opened_at, c.death_reported_at, c.safety_deadline, p.full_name, c.reporter_email
from cases c join profiles p on p.id = c.owner_id
where c.status not in ('cancelled', 'delivered')
order by c.opened_at desc;
```

Certidão recebida (para os lembretes):
```sql
select admin_mark_certificate_received('ID-DO-CASO');
```

Certidão válida (começa o prazo de segurança) ou inválida (volta a pedir):
```sql
select admin_validate_certificate('ID-DO-CASO', true);
select admin_validate_certificate('ID-DO-CASO', false);
```

Fila de e-mails:
```sql
select template, to_email, status, attempts, error, created_at from email_outbox order by created_at desc limit 50;
```

Pausar todas as entregas (emergência) e voltar:
```sql
update config set value = 'true'  where key = 'deliveries_paused';
update config set value = 'false' where key = 'deliveries_paused';
```

E-mail de suporte que aparece no pedido de certidão e recebe as respostas:
```sql
update config set value = 'seu-email@exemplo.com' where key = 'reply_to_email';
```

## Modo teste

Com `test_mode = true`, o intervalo de check-in vira **minutos** (3, 6 ou 12). Para simular um falecimento numa tarde, encurte também os outros prazos (todos em minutos):
```sql
update config set value = 'true' where key = 'test_mode';
update config set value = v.value from (values
  ('checkin_reminder_1_minutes','5'), ('checkin_reminder_2_minutes','10'), ('alert_after_minutes','15'),
  ('guardian_retry_window_minutes','15'), ('safety_period_minutes','15')) v(key, value)
where config.key = v.key;
```
Para voltar ao normal: `test_mode = false` e os valores 10080, 20160, 30240, 20160 e 10080.
