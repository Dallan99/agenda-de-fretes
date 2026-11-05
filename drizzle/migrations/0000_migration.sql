create type public.app_role as enum ('admin', 'operador');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text,
  email text,
  created_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Perfis visíveis para autenticados" on public.profiles for select to authenticated using (true);
create policy "Usuário edita o próprio perfil" on public.profiles for update to authenticated using (auth.uid() = id);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "Ver próprios papéis ou admin vê todos" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)), new.email);
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'operador');
  end if;
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.contatos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  telefone text,
  empresa text,
  uf text,
  cidade_regiao text,
  modais text[] not null default '{}',
  observacao text,
  ativo boolean not null default true,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  atualizado_por uuid,
  atualizado_em timestamptz not null default now()
);
create index contatos_telefone_idx on public.contatos (telefone);
grant select, insert, update on public.contatos to authenticated;
grant all on public.contatos to service_role;
alter table public.contatos enable row level security;
create policy "Autenticados leem contatos" on public.contatos for select to authenticated using (true);
create policy "Autenticados criam contatos" on public.contatos for insert to authenticated with check (true);
create policy "Autenticados editam contatos" on public.contatos for update to authenticated using (true) with check (true);

create or replace function public.contatos_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.criado_por := auth.uid();
    new.criado_em := now();
    new.atualizado_por := auth.uid();
    new.atualizado_em := now();
    if new.ativo = false and not public.has_role(auth.uid(), 'admin') then
      new.ativo := true;
    end if;
  else
    new.criado_por := old.criado_por;
    new.criado_em := old.criado_em;
    new.atualizado_por := auth.uid();
    new.atualizado_em := now();
    if old.ativo is distinct from new.ativo and not public.has_role(auth.uid(), 'admin') then
      raise exception 'Somente administradores podem excluir ou reativar contatos';
    end if;
  end if;
  return new;
end; $$;
create trigger contatos_auditoria before insert or update on public.contatos
  for each row execute function public.contatos_auditoria();

create table public.mensagens_usuario (
  user_id uuid primary key,
  texto text not null default '',
  atualizado_em timestamptz not null default now()
);
grant select, insert, update, delete on public.mensagens_usuario to authenticated;
grant all on public.mensagens_usuario to service_role;
alter table public.mensagens_usuario enable row level security;
create policy "Própria mensagem" on public.mensagens_usuario for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.modelos_mensagem (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  nome text not null,
  texto text not null,
  criado_em timestamptz not null default now()
);
grant select, insert, update, delete on public.modelos_mensagem to authenticated;
grant all on public.modelos_mensagem to service_role;
alter table public.modelos_mensagem enable row level security;
create policy "Próprios modelos" on public.modelos_mensagem for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());