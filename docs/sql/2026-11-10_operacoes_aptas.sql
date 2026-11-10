-- Operações (clientes de last mile) em que motorista/veículo está apto a rodar.
-- Aditivo: não altera dados existentes. Rodar no SQL editor do Lovable Cloud.
alter table public.veiculos   add column if not exists operacoes_aptas text[] not null default '{}';
alter table public.motoristas add column if not exists operacoes_aptas text[] not null default '{}';
-- Reversão:
-- alter table public.veiculos drop column if exists operacoes_aptas;
-- alter table public.motoristas drop column if exists operacoes_aptas;
