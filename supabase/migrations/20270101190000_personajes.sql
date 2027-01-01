-- Personajes que manda la gente: uno por cuenta.
-- No hay ningún texto libre, y nadie puede saber desde fuera de quién es cada uno.

-- Para leer de la web si el personaje anterior ha muerto.
create extension if not exists http with schema extensions;

create table public.guests (
  owner uuid primary key references auth.users (id) on delete cascade,
  id uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  sex text not null check (sex in ('female', 'male')),
  sociability smallint not null check (sociability between 0 and 100),
  generosity smallint not null check (generosity between 0 and 100),
  courage smallint not null check (courage between 0 and 100),
  temper smallint not null check (temper between 0 and 100),
  -- Posición en las paletas de web/sprites.ts.
  skin smallint not null check (skin between 0 and 3),
  hair smallint not null check (hair between 0 and 4),
  clothes smallint not null check (clothes between 0 and 5)
);

-- Cada cuenta ve solo el suyo, y solo lo crea con send_guest.
alter table public.guests enable row level security;
revoke all on public.guests from public, anon, authenticated;
grant select on public.guests to authenticated;
create policy "cada cuenta ve el suyo" on public.guests
  for select to authenticated using (owner = (select auth.uid()));

-- Lo que lee la publicación de la web, sin dueños ni fechas. Por orden de llegada.
create function public.world_guests(after_position integer default 0)
returns table (
  id uuid, sex text,
  sociability smallint, generosity smallint, courage smallint, temper smallint,
  skin smallint, hair smallint, clothes smallint
)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.sex, g.sociability, g.generosity, g.courage, g.temper, g.skin, g.hair, g.clothes
  from public.guests g
  order by g.created_at, g.id
  offset greatest(after_position, 0) limit 500;
$$;

-- Si un personaje ya ha muerto, según lo publicado en la web. Se para si no se puede saber.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.guest_has_died(guest uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  response record;
  dies_at numeric;
begin
  select r.status, r.content into response
  from extensions.http_get('https://bilbostudios.github.io/Terrarium/guests.json') r;
  if response.status is distinct from 200 then
    raise exception 'world-unavailable';
  end if;
  dies_at := (response.content::jsonb -> 'arrived' -> guest::text ->> 'diesAt')::numeric;
  return coalesce(dies_at <= extract(epoch from now()) * 1000, false);
end;
$$;

-- Manda un personaje. Si ya había uno, solo si ha muerto.
create function public.send_guest(
  sex text,
  sociability integer, generosity integer, courage integer, temper integer,
  skin integer, hair integer, clothes integer
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  previous uuid;
  created uuid;
begin
  if me is null then
    raise exception 'not-signed-in';
  end if;
  -- Dos envíos a la vez de la misma cuenta van uno detrás de otro.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  select g.id into previous from public.guests g where g.owner = me;
  if previous is not null then
    if not private.guest_has_died(previous) then
      raise exception 'guest-alive';
    end if;
    delete from public.guests g where g.owner = me;
  end if;
  insert into public.guests (owner, sex, sociability, generosity, courage, temper, skin, hair, clothes)
  values (
    me, send_guest.sex,
    send_guest.sociability, send_guest.generosity, send_guest.courage, send_guest.temper,
    send_guest.skin, send_guest.hair, send_guest.clothes
  )
  returning guests.id into created;
  return created;
end;
$$;

-- Borra la cuenta y, con ella, lo que une a esa persona con su personaje.
create function public.delete_account()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not-signed-in';
  end if;
  delete from auth.users u where u.id = (select auth.uid());
end;
$$;

revoke all on function private.guest_has_died(uuid) from public, anon, authenticated;
revoke all on function public.world_guests(integer) from public, anon, authenticated;
revoke all on function public.send_guest(text, integer, integer, integer, integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.delete_account() from public, anon, authenticated;
grant execute on function public.world_guests(integer) to anon, authenticated;
grant execute on function public.send_guest(text, integer, integer, integer, integer, integer, integer, integer) to authenticated;
grant execute on function public.delete_account() to authenticated;
