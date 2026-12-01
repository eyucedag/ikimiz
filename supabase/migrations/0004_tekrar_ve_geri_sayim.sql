-- İkimiz · Sprint 4: tekrarlayan etkinlikler, geri sayım kartları, birliktelik tarihi
-- 0003'ten sonra bir kez çalıştırın.

-- Tekrar: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly'
-- Aylık tekrarda o gün olmayan aylar atlanır (31'i), yıllıkta 29 Şubat yalnızca artık yıllarda olur.
alter table public.events
  add column repeat text not null default 'none'
    check (repeat in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  -- Bugün ekranında "X gün kaldı" kartı olarak gösterilsin mi
  add column countdown boolean not null default false;

-- Birliktelik tarihi (couples.anniversary) 0001'de var; geçerliliği (gelecekte olamaz) uygulama denetler.

-- Eşin tarihi değiştirdiğini diğeri hemen görsün.
alter publication supabase_realtime add table public.couples;

-- Yeni plan bildiriminde tekrarı da söyle.
create or replace function public.on_partner_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sender_name text;
begin
  if tg_table_name = 'kisses' then
    if exists (
      select 1 from public.kisses
       where sender_id = new.sender_id and id <> new.id and created_at > now() - interval '30 seconds'
    ) then
      return new;
    end if;
    select display_name into sender_name from public.profiles where id = new.sender_id;
    perform public.notify_partner(new.sender_id, '💋 Öpücük!', sender_name || ' sana bir öpücük gönderdi', jsonb_build_object('type', 'kiss'));

  elsif tg_table_name = 'notes' then
    select display_name into sender_name from public.profiles where id = new.author_id;
    perform public.notify_partner(new.author_id, '💌 ' || sender_name || ' not bıraktı', left(new.body, 140), jsonb_build_object('type', 'note'));

  elsif tg_table_name = 'moods' then
    select display_name into sender_name from public.profiles where id = new.user_id;
    perform public.notify_partner(new.user_id, sender_name || ' bugün ' || public.mood_label(new.mood),
      coalesce(nullif(new.note, ''), 'Ruh hâlini güncelledi'), jsonb_build_object('type', 'mood'));

  elsif tg_table_name = 'events' then
    select display_name into sender_name from public.profiles where id = new.created_by;
    perform public.notify_partner(new.created_by, '📅 Yeni plan: ' || new.title,
      sender_name || ' takvime ekledi · ' || to_char(new.event_date, 'DD.MM.YYYY') ||
      coalesce(' ' || to_char(new.start_time, 'HH24:MI'), '') ||
      case new.repeat
        when 'daily' then ' · her gün'
        when 'weekly' then ' · her hafta'
        when 'monthly' then ' · her ay'
        when 'yearly' then ' · her yıl'
        else ''
      end,
      jsonb_build_object('type', 'event', 'id', new.id));
  end if;
  return new;
end;
$$;
