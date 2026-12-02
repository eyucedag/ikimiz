-- İkimiz · Sprint 6: davet kodu deneme sınırı, eşleşmeyi bitirmede 30 gün geri alma,
-- veri indirme ve hesap silme. 0005'ten sonra bir kez çalıştırın.

create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- Eşleşmeyi bitirme: çift hemen silinmez, 30 gün "bitmiş" olarak bekler
-- ---------------------------------------------------------------------------

alter table public.couples
  add column ended_at timestamptz,
  -- Bitiren kişi (hesabı silinmiş olabilir; bu yüzden yabancı anahtar yok)
  add column ended_by uuid,
  add column ended_reason text check (ended_reason in ('left', 'account_deleted'));

-- Bitmiş çiftin verisine artık erişilmez (RLS bu fonksiyonu kullanır).
create or replace function public.my_couple_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.couple_id
    from public.profiles p
    join public.couples c on c.id = p.couple_id
   where p.id = auth.uid() and c.ended_at is null;
$$;

-- Profildeki çift bağlantısı (bitmiş olsa bile)
create or replace function public.my_profile_couple_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select couple_id from public.profiles where id = auth.uid();
$$;

-- Bitmiş çiftteyken de adını değiştirebilsin; couple_id'yi yine değiştiremesin.
drop policy "profil güncelleme: yalnızca kendim" on public.profiles;
create policy "profil güncelleme: yalnızca kendim" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and couple_id is not distinct from public.my_profile_couple_id());

create or replace function public.leave_couple()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cid uuid := public.my_couple_id();
begin
  if cid is null then
    return;
  end if;
  update public.couples set ended_at = now(), ended_by = auth.uid(), ended_reason = 'left' where id = cid;
  -- Profil satırlarına dokun: iki tarafın uygulaması da canlı senkronla durumu hemen görsün.
  update public.profiles set couple_id = couple_id where couple_id = cid;
end;
$$;

-- Yalnızca bitiren kişi, 30 gün içinde ve iki taraf da başkasıyla eşleşmediyse geri alabilir.
create or replace function public.restore_couple()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.couples;
begin
  select * into c from public.couples where id = public.my_profile_couple_id() for update;
  if not found or c.ended_at is null then
    raise exception 'Geri alınacak bir eşleşme yok' using errcode = 'P0001';
  end if;
  if c.ended_reason <> 'left' or c.ended_by is distinct from auth.uid() then
    raise exception 'Eşleşmeyi yalnızca bitiren kişi geri alabilir' using errcode = 'P0001';
  end if;
  if c.ended_at < now() - interval '30 days' then
    raise exception 'Geri alma süresi (30 gün) doldu' using errcode = 'P0001';
  end if;
  if (select count(*) from public.profiles where couple_id = c.id) < 2 then
    raise exception 'Eşin bu arada başka biriyle eşleşmiş; eşleşme geri alınamaz' using errcode = 'P0001';
  end if;
  update public.couples set ended_at = null, ended_by = null, ended_reason = null where id = c.id;
  update public.profiles set couple_id = couple_id where couple_id = c.id;
end;
$$;

-- Uygulamanın yönlendirme için kullandığı durum bilgisi.
create or replace function public.my_couple_status()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case when c.id is null then null else jsonb_build_object(
    'couple_id', c.id,
    'ended_at', c.ended_at,
    'ended_reason', c.ended_reason,
    'ended_by_me', c.ended_by = auth.uid(),
    'partner_name', (select display_name from public.profiles where couple_id = c.id and id <> auth.uid() limit 1),
    'purge_at', c.ended_at + interval '30 days',
    'can_restore', c.ended_at is not null and c.ended_reason = 'left' and c.ended_by = auth.uid()
                   and c.ended_at >= now() - interval '30 days'
                   and (select count(*) from public.profiles where couple_id = c.id) = 2
  ) end
  from public.profiles p
  left join public.couples c on c.id = p.couple_id
  where p.id = auth.uid();
$$;

-- 30 günü dolan bitmiş çiftleri her gece sil (veriler cascade ile gider, profiller ayrılır).
select cron.schedule(
  'ikimiz-bitmis-ciftleri-temizle',
  '17 0 * * *',
  $$delete from public.couples where ended_at < now() - interval '30 days'$$
);

-- ---------------------------------------------------------------------------
-- Davet kodu: hatalı denemeleri say, saatte 10'dan fazlasına izin verme
-- ---------------------------------------------------------------------------

create table public.join_attempts (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index join_attempts_user_idx on public.join_attempts (user_id, attempted_at desc);
alter table public.join_attempts enable row level security; -- politika yok: yalnızca fonksiyonlar erişir

select cron.schedule(
  'ikimiz-eski-denemeleri-temizle',
  '23 0 * * *',
  $$delete from public.join_attempts where attempted_at < now() - interval '1 day'$$
);

-- Hata durumunda istisna yerine {"error": "..."} döner; böylece hatalı deneme kaydı geri alınmaz.
drop function public.join_with_code(text);
create function public.join_with_code(invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  inv        public.invites;
  new_couple uuid;
  recent     int;
begin
  if auth.uid() is null then
    return jsonb_build_object('error', 'Oturum açmanız gerekiyor');
  end if;
  if public.my_couple_id() is not null then
    return jsonb_build_object('error', 'Zaten bir eşle eşleşmişsiniz');
  end if;

  select count(*) into recent from public.join_attempts
   where user_id = auth.uid() and attempted_at > now() - interval '1 hour';
  if recent >= 10 then
    return jsonb_build_object('error', 'Çok fazla hatalı deneme yaptın. Bir saat sonra tekrar dene.');
  end if;

  select * into inv from public.invites where code = upper(trim(invite_code)) for update;

  if not found or inv.expires_at < now() then
    insert into public.join_attempts (user_id) values (auth.uid());
    return jsonb_build_object('error', 'Davet kodu geçersiz ya da süresi dolmuş',
                              'remaining', greatest(0, 9 - recent));
  end if;
  if inv.inviter_id = auth.uid() then
    return jsonb_build_object('error', 'Kendi davet kodunu kullanamazsın');
  end if;
  if exists (select 1 from public.profiles p join public.couples c on c.id = p.couple_id
              where p.id = inv.inviter_id and c.ended_at is null) then
    return jsonb_build_object('error', 'Bu davetin sahibi başka biriyle eşleşmiş');
  end if;

  insert into public.couples default values returning id into new_couple;
  update public.profiles set couple_id = new_couple where id in (auth.uid(), inv.inviter_id);
  delete from public.invites where inviter_id in (auth.uid(), inv.inviter_id);
  delete from public.join_attempts where user_id = auth.uid();

  return jsonb_build_object('couple_id', new_couple);
end;
$$;

revoke all on function public.join_with_code(text) from public, anon;
grant execute on function public.join_with_code(text) to authenticated;

-- create_invite: bitmiş çiftteki kişi de yeni davet oluşturabilsin (my_couple_id artık null döner).

-- ---------------------------------------------------------------------------
-- Verilerimi indir (KVKK: veri taşınabilirliği). Bitmiş çiftte de çalışır.
-- ---------------------------------------------------------------------------

create or replace function public.export_my_data()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with me as (select * from public.profiles where id = auth.uid()),
       cid as (select couple_id as id from me)
  select jsonb_build_object(
    'olusturulma', now(),
    'profil', (select jsonb_build_object('ad', display_name, 'eposta', (select email from auth.users where id = auth.uid()), 'kayit', created_at) from me),
    'es', (select display_name from public.profiles where couple_id = (select id from cid) and id <> auth.uid()),
    'cift', (select jsonb_build_object('birliktelik_tarihi', anniversary, 'eslesme', created_at, 'bitis', ended_at) from public.couples where id = (select id from cid)),
    'etkinlikler', coalesce((select jsonb_agg(jsonb_build_object('baslik', title, 'tarih', event_date, 'baslangic', start_time, 'bitis', end_time, 'tekrar', repeat, 'not', note) order by event_date) from public.events where couple_id = (select id from cid)), '[]'),
    'listeler', coalesce((select jsonb_agg(jsonb_build_object('ad', l.title, 'maddeler',
        coalesce((select jsonb_agg(jsonb_build_object('madde', i.text, 'tamam', i.done) order by i.created_at) from public.list_items i where i.list_id = l.id), '[]')) order by l.created_at)
      from public.lists l where l.couple_id = (select id from cid)), '[]'),
    'notlar', coalesce((select jsonb_agg(jsonb_build_object('yazan', case when author_id = auth.uid() then 'ben' else 'eşim' end, 'not', body, 'zaman', created_at) order by created_at) from public.notes where couple_id = (select id from cid)), '[]'),
    'ruh_halleri', coalesce((select jsonb_agg(jsonb_build_object('kim', case when user_id = auth.uid() then 'ben' else 'eşim' end, 'ruh_hali', mood, 'not', note, 'zaman', created_at) order by created_at) from public.moods where couple_id = (select id from cid)), '[]'),
    'opucukler', jsonb_build_object(
      'gonderdigim', (select count(*) from public.kisses where couple_id = (select id from cid) and sender_id = auth.uid()),
      'aldigim', (select count(*) from public.kisses where couple_id = (select id from cid) and sender_id <> auth.uid())),
    'anilar', coalesce((select jsonb_agg(jsonb_build_object('baslik', title, 'tarih', memory_date, 'not', note, 'ilk', is_milestone, 'fotograf', photo_path) order by memory_date) from public.memories where couple_id = (select id from cid)), '[]')
  );
$$;

revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

-- ---------------------------------------------------------------------------
-- Hesabı silme
-- ---------------------------------------------------------------------------

-- Etkin bir eşleşme varsa bitirilir (eşin 30 gün boyunca ortak verileri indirebilir),
-- ardından hesap ve kişinin kendi oluşturduğu içerikler silinir.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  cid uuid := public.my_couple_id();
begin
  if auth.uid() is null then
    raise exception 'Oturum açmanız gerekiyor' using errcode = '28000';
  end if;
  if cid is not null then
    update public.couples set ended_at = now(), ended_by = auth.uid(), ended_reason = 'account_deleted' where id = cid;
    update public.profiles set couple_id = couple_id where couple_id = cid and id <> auth.uid();
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.my_couple_status()  from public, anon;
revoke all on function public.restore_couple()    from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.my_couple_status()  to authenticated;
grant execute on function public.restore_couple()    to authenticated;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- Hesap silinince: kişisel içerik (not, ruh hâli, öpücük) hemen silinir;
-- ortak içerik (plan, liste, madde, anı) eşine 30 gün kalır, sonra çiftle birlikte silinir.
-- ---------------------------------------------------------------------------

alter table public.events alter column created_by drop not null;
alter table public.events drop constraint events_created_by_fkey,
  add constraint events_created_by_fkey foreign key (created_by) references public.profiles (id) on delete set null;

alter table public.lists alter column created_by drop not null;
alter table public.lists drop constraint lists_created_by_fkey,
  add constraint lists_created_by_fkey foreign key (created_by) references public.profiles (id) on delete set null;

alter table public.list_items alter column created_by drop not null;
alter table public.list_items drop constraint list_items_created_by_fkey,
  add constraint list_items_created_by_fkey foreign key (created_by) references public.profiles (id) on delete set null;

alter table public.memories alter column created_by drop not null;
alter table public.memories drop constraint memories_created_by_fkey,
  add constraint memories_created_by_fkey foreign key (created_by) references public.profiles (id) on delete set null;

-- Son üye de hesabını silerse indirecek kimse kalmaz: çifti 30 gün bekletmeden hemen sil.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  cid     uuid := public.my_couple_id();
  any_cid uuid := public.my_profile_couple_id();
begin
  if auth.uid() is null then
    raise exception 'Oturum açmanız gerekiyor' using errcode = '28000';
  end if;
  if cid is not null then
    update public.couples set ended_at = now(), ended_by = auth.uid(), ended_reason = 'account_deleted' where id = cid;
    update public.profiles set couple_id = couple_id where couple_id = cid and id <> auth.uid();
  end if;
  delete from auth.users where id = auth.uid();
  if any_cid is not null and not exists (select 1 from public.profiles where couple_id = any_cid) then
    delete from public.couples where id = any_cid;
  end if;
end;
$$;
