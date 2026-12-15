-- Destinatário sem e-mail próprio (por exemplo, uma criança):
-- a mensagem continua sendo para ele, mas é entregue a um adulto de confiança.
alter table public.recipients
  add column care_of_name text
  check (care_of_name is null or char_length(care_of_name) between 2 and 120);

comment on column public.recipients.care_of_name is
  'Nome de quem recebe por este destinatário. Quando preenchido, email e phone são dessa pessoa.';
