-- =============================================================================
-- LD Barbearia — runtime incremental para agenda pública segura
-- =============================================================================
--
-- Esta migration é ADITIVA e foi escrita para o schema documentado em
-- 20260818000000_existing_schema_baseline_documentation.sql.
--
-- Não recria nem remove nenhuma tabela existente e não contém seed de dados.
-- Ela não deve ser executada automaticamente pelo aplicativo; aplique-a pelo
-- fluxo controlado de migrations do projeto Supabase depois de revisá-la.
--
-- Premissas explícitas
-- - public.business_hours.weekday usa a convenção PostgreSQL EXTRACT(DOW):
--   0 = domingo, …, 6 = sábado.
-- - appointments.ends_at reserva também o buffer dos serviços. O snapshot em
--   appointment_items continua registrando apenas a duração do serviço.
-- - O único barbeiro público é selecionado por booking_settings.barber_id,
--   quando configurado e ativo; sem configuração, é usado o primeiro barbeiro
--   ativo. Isso permite adicionar a configuração sem presumir um UUID/seed.
-- - O telefone novo é salvo normalizado em E.164 brasileiro (+55…). Dados
--   legados não são reescritos por esta migration.
-- - A função pública de confirmação exige um UUID aleatório secreto, e não
--   aceita somente o public_code curto.
--
-- Segurança
-- - As funções que acessam dados privados usam SECURITY DEFINER, schema path
--   fixo e somente retornam os campos estritamente necessários.
-- - Não é concedido acesso público direto a customers, appointments ou
--   appointment_items.
-- - private.is_admin() já existe no schema e continua sendo a fonte de verdade
--   das políticas administrativas.
-- =============================================================================

-- Supabase/PostgreSQL atuais já expõem gen_random_uuid(); pgcrypto mantém a
-- migration compatível com instalações em que a função é provida pela extensão.
create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Leitura pública mínima para catálogo. A sondagem de produção mostrou que as
-- grants/policies declarados como existentes não estavam efetivos para a chave
-- publicável. Estas políticas são apenas aditivas e não removem políticas já
-- existentes.
-- -----------------------------------------------------------------------------

grant select on table public.barbers to anon, authenticated;
grant select on table public.services to anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'barbers'
      and policyname = 'ld_public_read_active_barbers'
  ) then
    create policy ld_public_read_active_barbers
      on public.barbers
      for select
      to anon, authenticated
      using (active = true);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'services'
      and policyname = 'ld_public_read_active_services'
  ) then
    create policy ld_public_read_active_services
      on public.services
      for select
      to anon, authenticated
      using (active = true);
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Configuração singleton da agenda. Nenhuma linha é inserida aqui: a aplicação
-- funciona com defaults seguros e deve permitir que um administrador escolha o
-- barbeiro explicitamente depois de a migration ser aplicada.
-- -----------------------------------------------------------------------------

create table if not exists public.booking_settings (
  id smallint primary key default 1,
  barber_id uuid null references public.barbers(id) on delete restrict,
  timezone text not null default 'America/Sao_Paulo',
  slot_interval_minutes smallint not null default 30,
  min_notice_minutes integer not null default 60,
  max_advance_days integer not null default 60,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint booking_settings_singleton_check check (id = 1),
  constraint booking_settings_slot_interval_check
    check (slot_interval_minutes between 5 and 120),
  constraint booking_settings_min_notice_check
    check (min_notice_minutes between 0 and 10080),
  constraint booking_settings_max_advance_check
    check (max_advance_days between 1 and 366)
);

alter table public.booking_settings enable row level security;

revoke all on table public.booking_settings from anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'booking_settings'
      and policyname = 'ld_admin_manage_booking_settings'
  ) then
    create policy ld_admin_manage_booking_settings
      on public.booking_settings
      for all
      to authenticated
      using (private.is_admin())
      with check (private.is_admin());
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Privilégios SQL mínimos do painel. O RLS existente continua decidindo quais
-- linhas cada administrador ativo pode acessar; estes GRANTs apenas permitem
-- que o papel authenticated alcance as operações usadas pelo aplicativo.
-- -----------------------------------------------------------------------------

-- O catálogo público e as RPCs são a única superfície direta permitida a anon.
revoke all on table
  public.admin_profiles,
  public.business_hours,
  public.schedule_blocks,
  public.customers,
  public.appointments,
  public.appointment_items
from anon;

grant select on table
  public.admin_profiles,
  public.customers,
  public.appointment_items
to authenticated;

grant select, update on table public.appointments to authenticated;
grant select, insert, delete on table public.schedule_blocks to authenticated;
grant insert, update on table public.services to authenticated;
grant select, insert, update, delete on table public.business_hours to authenticated;

-- -----------------------------------------------------------------------------
-- Tokens opacos para confirmação pública e uma chave de idempotência enviada
-- pelo cliente. As colunas permanecem nullable para preservar registros já
-- existentes; a RPC sempre grava ambos os valores em novas reservas.
-- -----------------------------------------------------------------------------

alter table public.appointments
  add column if not exists confirmation_token uuid;

alter table public.appointments
  add column if not exists idempotency_key uuid;

create unique index if not exists appointments_confirmation_token_unique_idx
  on public.appointments (confirmation_token)
  where confirmation_token is not null;

create unique index if not exists appointments_idempotency_key_unique_idx
  on public.appointments (idempotency_key)
  where idempotency_key is not null;

-- -----------------------------------------------------------------------------
-- Contexto privado compartilhado pelas RPCs. Não recebe grant para papéis da
-- API: é invocado internamente pelas funções públicas abaixo.
-- -----------------------------------------------------------------------------

create or replace function public.ld_booking_context()
returns table (
  barber_id uuid,
  timezone text,
  slot_interval_minutes integer,
  min_notice_minutes integer,
  max_advance_days integer
)
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
begin
  return query
  select
    b.id,
    coalesce(nullif(b.timezone, ''), nullif(s.timezone, ''), 'America/Sao_Paulo'),
    coalesce(s.slot_interval_minutes::integer, 30),
    coalesce(s.min_notice_minutes, 60),
    coalesce(s.max_advance_days, 60)
  from public.barbers as b
  left join public.booking_settings as s
    on s.id = 1
  where b.active = true
  order by
    case when b.id = s.barber_id then 0 else 1 end,
    b.created_at nulls last,
    b.id
  limit 1;
end;
$$;

revoke all on function public.ld_booking_context() from public, anon, authenticated;

-- Contexto mínimo que o calendário público precisa para usar o mesmo fuso e
-- horizonte que a disponibilidade no banco, sem expor o ID do barbeiro.
create or replace function public.get_public_booking_context()
returns table (
  timezone text,
  max_advance_days integer
)
language sql
security definer
set search_path = pg_catalog, pg_temp
as $$
  select context.timezone, context.max_advance_days
  from public.ld_booking_context() as context;
$$;

revoke all on function public.get_public_booking_context() from public, anon, authenticated;
grant execute on function public.get_public_booking_context() to anon, authenticated;

-- Normaliza telefones brasileiros sem alterar registros legados. Esta rotina
-- privada também torna as comparações de idempotência consistentes quando um
-- cliente antigo estiver salvo com pontuação ou sem o prefixo +55.
create or replace function public.ld_normalize_brazilian_phone(p_phone text)
returns text
language sql
immutable
strict
set search_path = pg_catalog, pg_temp
as $$
  with digits as (
    select regexp_replace(p_phone, '[^0-9]+', '', 'g') as value
  ), normalized as (
    select case
      when char_length(value) in (10, 11) then '55' || value
      else value
    end as value
    from digits
  )
  select case
    when value ~ '^55[1-9][0-9]{9,10}$' then '+' || value
    else null
  end
  from normalized;
$$;

revoke all on function public.ld_normalize_brazilian_phone(text)
  from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Triggers de exclusão cruzada. As constraints existentes impedem conflitos
-- appointment×appointment e block×block. O mesmo lock da linha do barbeiro é
-- adquirido pelos dois gatilhos para serializar appointment×block e evitar a
-- corrida em que duas transações validariam tabelas diferentes ao mesmo tempo.
-- -----------------------------------------------------------------------------

create or replace function public.ld_prevent_cross_schedule_conflicts()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
begin
  if new.starts_at is null
     or new.ends_at is null
     or new.ends_at <= new.starts_at then
    raise exception using
      errcode = '22023',
      message = 'O fim do intervalo deve ser posterior ao início.';
  end if;

  -- Todas as escritas concorrentes relevantes passam por este lock.
  perform 1
  from public.barbers as b
  where b.id = new.barber_id
  for update;

  if not found then
    raise exception using
      errcode = '23503',
      message = 'Barbeiro inexistente para o intervalo.';
  end if;

  if tg_table_name = 'appointments' then
    -- Somente os estados que bloqueiam agenda participam da proteção.
    if new.status in ('confirmed', 'checked_in') and exists (
      select 1
      from public.schedule_blocks as block
      where block.barber_id = new.barber_id
        and tstzrange(block.starts_at, block.ends_at, '[)')
            && tstzrange(new.starts_at, new.ends_at, '[)')
    ) then
      raise exception using
        errcode = '23P01',
        message = 'O horário solicitado coincide com um bloqueio de agenda.';
    end if;
  elsif tg_table_name = 'schedule_blocks' then
    if exists (
      select 1
      from public.appointments as appointment
      where appointment.barber_id = new.barber_id
        and appointment.status in ('confirmed', 'checked_in')
        and tstzrange(appointment.starts_at, appointment.ends_at, '[)')
            && tstzrange(new.starts_at, new.ends_at, '[)')
    ) then
      raise exception using
        errcode = '23P01',
        message = 'O bloqueio coincide com um agendamento ativo.';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.ld_prevent_cross_schedule_conflicts() from public, anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_trigger as t
    join pg_class as c on c.oid = t.tgrelid
    join pg_namespace as n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'appointments'
      and t.tgname = 'ld_appointments_prevent_schedule_block_overlap'
      and not t.tgisinternal
  ) then
    execute $trigger$
      create trigger ld_appointments_prevent_schedule_block_overlap
      before insert or update of barber_id, starts_at, ends_at, status
      on public.appointments
      for each row
      execute function public.ld_prevent_cross_schedule_conflicts()
    $trigger$;
  end if;

  if not exists (
    select 1
    from pg_trigger as t
    join pg_class as c on c.oid = t.tgrelid
    join pg_namespace as n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'schedule_blocks'
      and t.tgname = 'ld_schedule_blocks_prevent_appointment_overlap'
      and not t.tgisinternal
  ) then
    execute $trigger$
      create trigger ld_schedule_blocks_prevent_appointment_overlap
      before insert or update of barber_id, starts_at, ends_at
      on public.schedule_blocks
      for each row
      execute function public.ld_prevent_cross_schedule_conflicts()
    $trigger$;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Retorna slots livres reais para uma data local. Serviços inativos, IDs
-- duplicados, preço/duração inválidos, intervalo fora do horizonte e datas sem
-- expediente são tratados no banco, nunca aceitos por confiança do navegador.
-- -----------------------------------------------------------------------------

create or replace function public.get_available_slots(
  p_service_ids uuid[],
  p_date date
)
returns table (
  starts_at timestamptz,
  ends_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_barber_id uuid;
  v_timezone text;
  v_slot_interval integer;
  v_min_notice integer;
  v_max_advance integer;
  v_service_count integer;
  v_total_minutes integer;
  v_local_today date;
  v_minimum_start timestamptz;
begin
  if p_date is null then
    raise exception using errcode = '22023', message = 'A data é obrigatória.';
  end if;

  if coalesce(cardinality(p_service_ids), 0) = 0
     or cardinality(p_service_ids) > 12
     or exists (select 1 from unnest(p_service_ids) as selected(id) where selected.id is null)
     or (select count(distinct selected.id) from unnest(p_service_ids) as selected(id))
        <> cardinality(p_service_ids) then
    raise exception using errcode = '22023', message = 'Selecione ao menos um serviço válido, sem duplicidades.';
  end if;

  select
    context.barber_id,
    context.timezone,
    context.slot_interval_minutes,
    context.min_notice_minutes,
    context.max_advance_days
  into
    v_barber_id,
    v_timezone,
    v_slot_interval,
    v_min_notice,
    v_max_advance
  from public.ld_booking_context() as context;

  if not found then
    -- Nenhum barbeiro ativo significa agenda pública fechada, sem expor dados.
    return;
  end if;

  if not exists (
    select 1 from pg_catalog.pg_timezone_names where name = v_timezone
  ) then
    raise exception using errcode = '22023', message = 'O fuso horário configurado é inválido.';
  end if;

  v_local_today := (now() at time zone v_timezone)::date;
  if p_date < v_local_today or p_date > v_local_today + v_max_advance then
    return;
  end if;

  select
    count(*)::integer,
    coalesce(sum(service.duration_minutes + service.buffer_minutes), 0)::integer
  into v_service_count, v_total_minutes
  from public.services as service
  where service.id = any(p_service_ids)
    and service.active = true
    and service.price_cents >= 0
    and service.duration_minutes > 0
    and service.buffer_minutes >= 0;

  if v_service_count <> cardinality(p_service_ids) then
    raise exception using errcode = '22023', message = 'Um ou mais serviços não estão disponíveis.';
  end if;

  v_minimum_start := now() + make_interval(mins => v_min_notice);

  return query
  select distinct
    candidate.starts_at,
    candidate.starts_at + make_interval(mins => v_total_minutes)
  from public.business_hours as business_hour
  cross join lateral generate_series(
    ((p_date + business_hour.open_time) at time zone v_timezone),
    ((p_date + business_hour.close_time) at time zone v_timezone)
      - make_interval(mins => v_total_minutes),
    make_interval(mins => v_slot_interval)
  ) as candidate(starts_at)
  where business_hour.barber_id = v_barber_id
    and business_hour.weekday = extract(dow from p_date)::smallint
    and business_hour.close_time > business_hour.open_time
    and candidate.starts_at >= v_minimum_start
    and not exists (
      select 1
      from public.appointments as appointment
      where appointment.barber_id = v_barber_id
        and appointment.status in ('confirmed', 'checked_in')
        and tstzrange(appointment.starts_at, appointment.ends_at, '[)')
            && tstzrange(
              candidate.starts_at,
              candidate.starts_at + make_interval(mins => v_total_minutes),
              '[)'
            )
    )
    and not exists (
      select 1
      from public.schedule_blocks as block
      where block.barber_id = v_barber_id
        and tstzrange(block.starts_at, block.ends_at, '[)')
            && tstzrange(
              candidate.starts_at,
              candidate.starts_at + make_interval(mins => v_total_minutes),
              '[)'
            )
    )
  order by candidate.starts_at;
end;
$$;

revoke all on function public.get_available_slots(uuid[], date) from public, anon, authenticated;
grant execute on function public.get_available_slots(uuid[], date) to anon, authenticated;

-- Retorna somente os dias que possuem pelo menos um slot no intervalo. A faixa
-- é limitada a 93 dias para impedir uma enumeração pública excessiva e também é
-- intersectada com o horizonte configurado.
create or replace function public.get_available_dates(
  p_service_ids uuid[],
  p_from date,
  p_to date
)
returns table (
  available_date date
)
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_timezone text;
  v_max_advance integer;
  v_local_today date;
  v_effective_from date;
  v_effective_to date;
begin
  if p_from is null or p_to is null or p_to < p_from then
    raise exception using errcode = '22023', message = 'Informe um intervalo de datas válido.';
  end if;

  if p_to - p_from > 93 then
    raise exception using errcode = '22023', message = 'Consulte no máximo 93 dias por vez.';
  end if;

  select context.timezone, context.max_advance_days
  into v_timezone, v_max_advance
  from public.ld_booking_context() as context;

  if not found then
    return;
  end if;

  if not exists (
    select 1 from pg_catalog.pg_timezone_names where name = v_timezone
  ) then
    raise exception using errcode = '22023', message = 'O fuso horário configurado é inválido.';
  end if;

  v_local_today := (now() at time zone v_timezone)::date;
  v_effective_from := greatest(p_from, v_local_today);
  v_effective_to := least(p_to, v_local_today + v_max_advance);

  if v_effective_from > v_effective_to then
    return;
  end if;

  return query
  select calendar_day.day::date
  from generate_series(
    v_effective_from::timestamp,
    v_effective_to::timestamp,
    interval '1 day'
  ) as calendar_day(day)
  where exists (
    select 1
    from public.get_available_slots(p_service_ids, calendar_day.day::date)
    limit 1
  )
  order by calendar_day.day;
end;
$$;

revoke all on function public.get_available_dates(uuid[], date, date) from public, anon, authenticated;
grant execute on function public.get_available_dates(uuid[], date, date) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Cria uma reserva pública de forma atômica. A função recalcula preço,
-- duração+buffer, expediente e disponibilidade no servidor. A exclusão GiST
-- existente e os gatilhos cruzados são a última linha de defesa contra corridas.
-- -----------------------------------------------------------------------------

create or replace function public.create_public_appointment(
  p_service_ids uuid[],
  p_starts_at timestamptz,
  p_customer_name text,
  p_phone text,
  p_email text,
  p_notes text,
  p_idempotency_key uuid
)
returns table (
  public_code text,
  confirmation_token uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  total_cents integer,
  status text
)
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_barber_id uuid;
  v_timezone text;
  v_customer_id uuid;
  v_appointment_id uuid;
  v_normalized_phone text;
  v_name text;
  v_email text;
  v_notes text;
  v_ends_at timestamptz;
  v_total_cents integer;
  v_public_code text;
  v_confirmation_token uuid;
  v_attempt integer;
  v_existing record;
begin
  if p_starts_at is null then
    raise exception using errcode = '22023', message = 'O horário inicial é obrigatório.';
  end if;

  if p_idempotency_key is null then
    raise exception using errcode = '22023', message = 'A chave de idempotência é obrigatória.';
  end if;

  if coalesce(cardinality(p_service_ids), 0) > 12 then
    raise exception using errcode = '22023', message = 'Selecione no máximo doze serviços por reserva.';
  end if;

  v_name := btrim(coalesce(p_customer_name, ''));
  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception using errcode = '22023', message = 'Informe um nome entre 2 e 120 caracteres.';
  end if;

  v_normalized_phone := public.ld_normalize_brazilian_phone(p_phone);
  if v_normalized_phone is null then
    raise exception using errcode = '22023', message = 'Informe um telefone brasileiro válido.';
  end if;

  v_email := nullif(lower(btrim(coalesce(p_email, ''))), '');
  if v_email is not null
     and (char_length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then
    raise exception using errcode = '22023', message = 'Informe um e-mail válido.';
  end if;

  v_notes := nullif(btrim(coalesce(p_notes, '')), '');
  if v_notes is not null and char_length(v_notes) > 1000 then
    raise exception using errcode = '22023', message = 'As observações podem ter no máximo 1000 caracteres.';
  end if;

  -- Uma repetição de POST retorna a mesma reserva somente ao mesmo telefone.
  select
    appointment.public_code,
    appointment.confirmation_token,
    appointment.starts_at,
    appointment.ends_at,
    appointment.total_cents,
    appointment.status,
    customer.phone
  into v_existing
  from public.appointments as appointment
  join public.customers as customer on customer.id = appointment.customer_id
  where appointment.idempotency_key = p_idempotency_key
  limit 1;

  if found then
    if public.ld_normalize_brazilian_phone(v_existing.phone) is distinct from v_normalized_phone then
      raise exception using errcode = '42501', message = 'A chave de idempotência não pertence a este telefone.';
    end if;

    return query
    select
      v_existing.public_code,
      v_existing.confirmation_token,
      v_existing.starts_at,
      v_existing.ends_at,
      v_existing.total_cents,
      v_existing.status;
    return;
  end if;

  -- Congela a configuração singleton existente durante esta transação. Sem
  -- linha ainda configurada não há seed a bloquear; nesse caso o fallback para
  -- o único barbeiro ativo continua determinístico.
  perform 1
  from public.booking_settings
  where id = 1
  for share;

  select context.barber_id, context.timezone
  into v_barber_id, v_timezone
  from public.ld_booking_context() as context;

  if not found then
    raise exception using errcode = '22023', message = 'Não há barbeiro disponível para agendamento.';
  end if;

  -- Serializa também com criação/edição de bloqueios por meio do mesmo barbeiro.
  select coalesce(nullif(barber.timezone, ''), v_timezone)
  into v_timezone
  from public.barbers as barber
  where barber.id = v_barber_id
    and barber.active = true
  for update;

  if not found then
    raise exception using errcode = '23P01', message = 'A agenda foi atualizada. Escolha outro horário.';
  end if;

  -- Impede que uma edição administrativa de preço/duração/buffer ou do
  -- expediente aplicável se intercale entre a validação e o snapshot.
  perform 1
  from public.services as service
  where service.id = any(p_service_ids)
  for share;

  perform 1
  from public.business_hours as business_hour
  where business_hour.barber_id = v_barber_id
    and business_hour.weekday = extract(dow from (p_starts_at at time zone v_timezone)::date)::smallint
  for share;

  -- Se uma tentativa idêntica aguardou o lock do barbeiro, a primeira já pode
  -- ter sido confirmada. Releia a idempotência antes de testar o slot para que
  -- a segunda resposta continue sendo a mesma reserva, e não um falso conflito.
  select
    appointment.public_code,
    appointment.confirmation_token,
    appointment.starts_at,
    appointment.ends_at,
    appointment.total_cents,
    appointment.status,
    customer.phone
  into v_existing
  from public.appointments as appointment
  join public.customers as customer on customer.id = appointment.customer_id
  where appointment.idempotency_key = p_idempotency_key
  limit 1;

  if found then
    if public.ld_normalize_brazilian_phone(v_existing.phone) is distinct from v_normalized_phone then
      raise exception using errcode = '42501', message = 'A chave de idempotência não pertence a este telefone.';
    end if;

    return query
    select
      v_existing.public_code,
      v_existing.confirmation_token,
      v_existing.starts_at,
      v_existing.ends_at,
      v_existing.total_cents,
      v_existing.status;
    return;
  end if;

  -- A RPC de disponibilidade verifica serviços ativos, duração, buffer,
  -- antecedência, horizonte, expediente, reservas e bloqueios.
  select slot.ends_at
  into v_ends_at
  from public.get_available_slots(
    p_service_ids,
    (p_starts_at at time zone v_timezone)::date
  ) as slot
  where slot.starts_at = p_starts_at
  limit 1;

  if v_ends_at is null then
    raise exception using
      errcode = '23P01',
      message = 'Este horário não está mais disponível. Atualize os horários e tente novamente.';
  end if;

  select coalesce(sum(service.price_cents), 0)::integer
  into v_total_cents
  from public.services as service
  where service.id = any(p_service_ids)
    and service.active = true
    and service.price_cents >= 0
    and service.duration_minutes > 0
    and service.buffer_minutes >= 0;

  -- A chamada anterior já valida os IDs; esta guarda adicional evita inserir
  -- snapshot parcial caso uma alteração administrativa concorra com o POST.
  if (select count(*) from public.services as service
      where service.id = any(p_service_ids)
        and service.active = true
        and service.price_cents >= 0
        and service.duration_minutes > 0
        and service.buffer_minutes >= 0)
      <> cardinality(p_service_ids) then
    raise exception using errcode = '23P01', message = 'Os serviços foram atualizados. Revise sua seleção.';
  end if;

  -- Reaproveita também clientes legados que tenham o mesmo número salvo com
  -- pontuação ou sem o prefixo `+`. Um POST anônimo nunca reescreve nome,
  -- e-mail ou telefone de um perfil existente: informar um número não prova
  -- sua posse. Novos cadastros usam sempre o formato normalizado.
  select customer.id
  into v_customer_id
  from public.customers as customer
  where public.ld_normalize_brazilian_phone(customer.phone) = v_normalized_phone
  order by customer.created_at nulls last, customer.id
  limit 1
  for update;

  if not found then
    insert into public.customers (
      id,
      name,
      phone,
      email,
      created_at,
      updated_at
    )
    values (
      gen_random_uuid(),
      v_name,
      v_normalized_phone,
      v_email,
      now(),
      now()
    )
    on conflict (phone) do nothing
    returning id into v_customer_id;

    if v_customer_id is null then
      select customer.id
      into v_customer_id
      from public.customers as customer
      where public.ld_normalize_brazilian_phone(customer.phone) = v_normalized_phone
      order by customer.created_at nulls last, customer.id
      limit 1
      for update;

      if not found then
        raise exception using errcode = '23505', message = 'Não foi possível reutilizar o cliente.';
      end if;
    end if;
  end if;

  -- O índice único da idempotência também protege duas requisições idênticas
  -- concorrentes. Colisões de public_code/token são extremamente improváveis,
  -- mas recebem até cinco novas tentativas sem expor registros de terceiros.
  for v_attempt in 1..5 loop
    v_public_code := 'LD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    v_confirmation_token := gen_random_uuid();
    v_appointment_id := gen_random_uuid();

    begin
      insert into public.appointments (
        id,
        public_code,
        barber_id,
        customer_id,
        starts_at,
        ends_at,
        status,
        total_cents,
        notes,
        confirmation_token,
        idempotency_key,
        created_at,
        updated_at
      )
      values (
        v_appointment_id,
        v_public_code,
        v_barber_id,
        v_customer_id,
        p_starts_at,
        v_ends_at,
        'confirmed',
        v_total_cents,
        v_notes,
        v_confirmation_token,
        p_idempotency_key,
        now(),
        now()
      );
      exit;
    exception
      when unique_violation then
        select
          appointment.id,
          appointment.public_code,
          appointment.confirmation_token,
          appointment.starts_at,
          appointment.ends_at,
          appointment.total_cents,
          appointment.status,
          customer.phone
        into v_existing
        from public.appointments as appointment
        join public.customers as customer on customer.id = appointment.customer_id
        where appointment.idempotency_key = p_idempotency_key
        limit 1;

        if found then
          if public.ld_normalize_brazilian_phone(v_existing.phone) is distinct from v_normalized_phone then
            raise exception using errcode = '42501', message = 'A chave de idempotência não pertence a este telefone.';
          end if;

          return query
          select
            v_existing.public_code,
            v_existing.confirmation_token,
            v_existing.starts_at,
            v_existing.ends_at,
            v_existing.total_cents,
            v_existing.status;
          return;
        end if;

        if v_attempt = 5 then
          raise;
        end if;
    end;
  end loop;

  insert into public.appointment_items (
    id,
    appointment_id,
    service_id,
    service_name,
    price_cents,
    duration_minutes,
    display_order
  )
  select
    gen_random_uuid(),
    v_appointment_id,
    service.id,
    service.name,
    service.price_cents,
    service.duration_minutes,
    selected.ordinality::integer
  from unnest(p_service_ids) with ordinality as selected(service_id, ordinality)
  join public.services as service on service.id = selected.service_id
  order by selected.ordinality;

  return query
  select
    v_public_code,
    v_confirmation_token,
    p_starts_at,
    v_ends_at,
    v_total_cents,
    'confirmed'::text;
end;
$$;

revoke all on function public.create_public_appointment(uuid[], timestamptz, text, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.create_public_appointment(uuid[], timestamptz, text, text, text, text, uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reagendamento administrativo. O intervalo original de appointments é o
-- snapshot imutável usado aqui: ele já contém duração dos itens + buffer que
-- bloqueava a agenda na confirmação inicial. Portanto um serviço desativado ou
-- editado depois da reserva não altera silenciosamente sua duração reservada.
-- -----------------------------------------------------------------------------

create or replace function public.reschedule_admin_appointment(
  p_appointment_id uuid,
  p_starts_at timestamptz
)
returns table (
  starts_at timestamptz,
  ends_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  v_barber_id uuid;
  v_timezone text;
  v_barber_active boolean;
  v_status text;
  v_original_starts_at timestamptz;
  v_original_ends_at timestamptz;
  v_ends_at timestamptz;
  v_local_date date;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception using errcode = '42501', message = 'Apenas administradores ativos podem reagendar.';
  end if;

  if p_appointment_id is null or p_starts_at is null then
    raise exception using errcode = '22023', message = 'Agendamento e novo horário são obrigatórios.';
  end if;

  select
    appointment.barber_id,
    coalesce(nullif(barber.timezone, ''), 'America/Sao_Paulo'),
    barber.active,
    appointment.status,
    appointment.starts_at,
    appointment.ends_at
  into
    v_barber_id,
    v_timezone,
    v_barber_active,
    v_status,
    v_original_starts_at,
    v_original_ends_at
  from public.appointments as appointment
  join public.barbers as barber on barber.id = appointment.barber_id
  where appointment.id = p_appointment_id
  for update of appointment, barber;

  if not found then
    raise exception using errcode = '22023', message = 'Agendamento não encontrado.';
  end if;

  if v_status <> 'confirmed' then
    raise exception using errcode = '22023', message = 'Somente agendamentos confirmados podem ser reagendados.';
  end if;

  if v_barber_active is distinct from true then
    raise exception using errcode = '22023', message = 'O barbeiro deste agendamento não está ativo.';
  end if;

  if v_original_ends_at <= v_original_starts_at then
    raise exception using errcode = '22023', message = 'O intervalo original do agendamento é inválido.';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_timezone_names where name = v_timezone
  ) then
    raise exception using errcode = '22023', message = 'O fuso horário do barbeiro é inválido.';
  end if;

  if p_starts_at <= now() then
    raise exception using errcode = '22023', message = 'Escolha um horário futuro para reagendar.';
  end if;

  v_ends_at := p_starts_at + (v_original_ends_at - v_original_starts_at);
  v_local_date := (p_starts_at at time zone v_timezone)::date;

  -- Evita uma edição concorrente do período de expediente que foi validado.
  perform 1
  from public.business_hours as business_hour
  where business_hour.barber_id = v_barber_id
    and business_hour.weekday = extract(dow from v_local_date)::smallint
  for share;

  if not exists (
    select 1
    from public.business_hours as business_hour
    where business_hour.barber_id = v_barber_id
      and business_hour.weekday = extract(dow from v_local_date)::smallint
      and business_hour.close_time > business_hour.open_time
      and p_starts_at >= ((v_local_date + business_hour.open_time) at time zone v_timezone)
      and v_ends_at <= ((v_local_date + business_hour.close_time) at time zone v_timezone)
  ) then
    raise exception using errcode = '22023', message = 'O novo horário não cabe no expediente configurado.';
  end if;

  if exists (
    select 1
    from public.schedule_blocks as block
    where block.barber_id = v_barber_id
      and tstzrange(block.starts_at, block.ends_at, '[)')
          && tstzrange(p_starts_at, v_ends_at, '[)')
  ) then
    raise exception using errcode = '23P01', message = 'O novo horário coincide com um bloqueio.';
  end if;

  if exists (
    select 1
    from public.appointments as other_appointment
    where other_appointment.barber_id = v_barber_id
      and other_appointment.id <> p_appointment_id
      and other_appointment.status in ('confirmed', 'checked_in')
      and tstzrange(other_appointment.starts_at, other_appointment.ends_at, '[)')
          && tstzrange(p_starts_at, v_ends_at, '[)')
  ) then
    raise exception using errcode = '23P01', message = 'O novo horário já está ocupado.';
  end if;

  update public.appointments
  set
    starts_at = p_starts_at,
    ends_at = v_ends_at,
    updated_at = now()
  where id = p_appointment_id;

  return query
  select p_starts_at, v_ends_at;
end;
$$;

revoke all on function public.reschedule_admin_appointment(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.reschedule_admin_appointment(uuid, timestamptz) to authenticated;

-- -----------------------------------------------------------------------------
-- Confirmação pública por capability token. Nenhuma consulta por código curto,
-- telefone, ID de cliente ou ID de agendamento é disponibilizada publicamente.
-- -----------------------------------------------------------------------------

create or replace function public.get_public_confirmation(
  p_confirmation_token uuid
)
returns table (
  public_code text,
  starts_at timestamptz,
  ends_at timestamptz,
  status text,
  total_cents integer,
  customer_name text,
  service_names text[]
)
language sql
security definer
set search_path = pg_catalog, pg_temp
as $$
  select
    appointment.public_code,
    appointment.starts_at,
    appointment.ends_at,
    appointment.status,
    appointment.total_cents,
    customer.name,
    coalesce(
      array_agg(item.service_name order by item.display_order)
        filter (where item.id is not null),
      array[]::text[]
    ) as service_names
  from public.appointments as appointment
  join public.customers as customer
    on customer.id = appointment.customer_id
  left join public.appointment_items as item
    on item.appointment_id = appointment.id
  where appointment.confirmation_token = p_confirmation_token
  group by
    appointment.id,
    appointment.public_code,
    appointment.starts_at,
    appointment.ends_at,
    appointment.status,
    appointment.total_cents,
    customer.name;
$$;

revoke all on function public.get_public_confirmation(uuid) from public, anon, authenticated;
grant execute on function public.get_public_confirmation(uuid) to anon, authenticated;

-- End of incremental migration.
