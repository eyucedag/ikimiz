-- İkimiz · Günün Sorusu ve Ortak Harcamalar.
-- 0013'ten sonra bir kez çalıştırın.

-- ===========================================================================
-- Günün Sorusu: soru uygulamadaki listeden tarihe göre seçilir (ikisine aynı soru).
-- Eşin cevabı, sen o günün sorusunu cevaplayana kadar görünmez.
-- ===========================================================================
create table public.question_answers (
  id              uuid primary key default gen_random_uuid(),
  couple_id       uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  user_id         uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  answer_date     date not null,
  question_index  integer not null check (question_index between 0 and 999),
  answer          text not null check (char_length(answer) between 1 and 1000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, answer_date)
);
create index question_answers_couple_idx on public.question_answers (couple_id, answer_date desc);

alter table public.question_answers enable row level security;

-- Kendi cevabın her zaman; eşinin cevabı ancak sen de aynı günü cevapladıysan.
-- (Politika kendi tablosuna doğrudan bakarsa sonsuz döngü olur; kontrol bu fonksiyonla yapılır.)
create or replace function public.i_answered(p_couple uuid, p_date date)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.question_answers
    where user_id = auth.uid() and couple_id = p_couple and answer_date = p_date
  );
$$;
revoke all on function public.i_answered(uuid, date) from public, anon;
grant execute on function public.i_answered(uuid, date) to authenticated;

create policy "cevap okuma" on public.question_answers for select using (
  question_answers.couple_id = public.my_couple_id()
  and (question_answers.user_id = auth.uid() or public.i_answered(question_answers.couple_id, question_answers.answer_date))
);
create policy "cevap ekleme" on public.question_answers for insert
  with check (couple_id = public.my_couple_id() and user_id = auth.uid());
create policy "cevap güncelleme" on public.question_answers for update
  using (couple_id = public.my_couple_id() and user_id = auth.uid())
  with check (couple_id = public.my_couple_id() and user_id = auth.uid());
create policy "cevap silme" on public.question_answers for delete
  using (couple_id = public.my_couple_id() and user_id = auth.uid());
grant select, insert, update, delete on public.question_answers to authenticated;

-- Yalnızca bugün (saat dilimi için bir gün pay) cevaplanır; soru numarası sonradan değişmez.
create or replace function public.check_question_answer()
returns trigger
language plpgsql
as $$
begin
  if new.answer_date not between current_date - 1 and current_date + 1 then
    raise exception 'Yalnızca günün sorusu cevaplanabilir.' using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' then
    new.answer_date := old.answer_date;
    new.question_index := old.question_index;
    new.updated_at := clock_timestamp();
  end if;
  return new;
end;
$$;
create trigger question_answers_check before insert or update on public.question_answers
  for each row execute function public.check_question_answer();

-- Eşe bildirim: "cevapladı" (cevabı göstermeden); ikisi de cevaplayınca "cevaplar açıldı"
create or replace function public.on_question_answer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  name  text;
  both_answered boolean;
begin
  if actor is null then
    return new;
  end if;
  select display_name into name from public.profiles where id = actor;
  name := coalesce(name, 'Partnerin');
  select count(*) = 2 into both_answered from public.question_answers
    where couple_id = new.couple_id and answer_date = new.answer_date;
  if both_answered then
    perform public.add_partner_activity(actor, 'question', '💬 Günün sorusunda cevaplar açıldı', name || ' de cevapladı; cevabını görebilirsin.', jsonb_build_object('date', new.answer_date));
  else
    perform public.add_partner_activity(actor, 'question', '💬 ' || name || ' günün sorusunu cevapladı', 'Sen de cevapla, cevaplarınız açılsın.', jsonb_build_object('date', new.answer_date));
  end if;
  return new;
end;
$$;
create trigger question_answers_notify after insert on public.question_answers
  for each row execute function public.on_question_answer();

-- ===========================================================================
-- Ortak Harcamalar: kim ödedi, ödeyenin payı (%), hesaplaşma ödemeleri
-- ===========================================================================
create table public.expenses (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null default public.my_couple_id() references public.couples (id) on delete cascade,
  created_by   uuid default auth.uid() references public.profiles (id) on delete set null,
  kind         text not null default 'harcama' check (kind in ('harcama', 'odeme')),
  paid_by      uuid not null references public.profiles (id) on delete cascade,
  amount       numeric(12, 2) not null check (amount > 0 and amount <= 10000000),
  description  text not null check (char_length(description) between 1 and 120),
  category     text not null default 'diger' check (category in ('market', 'fatura', 'kira', 'yemek', 'ulasim', 'eglence', 'tatil', 'hediye', 'saglik', 'ev', 'diger')),
  -- Ödeyenin kendi payı yüzde olarak: 50 = yarı yarıya, 100 = hepsi ödeyenin, 0 = hepsi eşin
  payer_share  numeric(5, 2) not null default 50 check (payer_share between 0 and 100),
  spent_on     date not null default current_date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (kind = 'harcama' or payer_share = 0)
);
create index expenses_couple_idx on public.expenses (couple_id, spent_on desc, created_at desc);

alter table public.expenses enable row level security;
create policy "çift üyeleri" on public.expenses for all
  using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());
grant select, insert, update, delete on public.expenses to authenticated;

-- Ödeyen çiftin üyesi olmalı
create or replace function public.check_expense()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Yalnızca ekleme ya da ilgili alan değişince denetle (hesap silinirken created_by'ın
  -- boşaltılması gibi sistem güncellemeleri engellenmesin).
  if (tg_op = 'INSERT' or new.paid_by is distinct from old.paid_by)
     and not exists (select 1 from public.profiles where id = new.paid_by and couple_id = new.couple_id) then
    raise exception 'Ödeyen kişi bu çiftin üyesi değil.' using errcode = 'check_violation';
  end if;
  if (tg_op = 'INSERT' or new.spent_on is distinct from old.spent_on) and new.spent_on > current_date + 1 then
    raise exception 'Harcama tarihi gelecekte olamaz.' using errcode = 'check_violation';
  end if;
  -- Oluşturan değiştirilemez; yalnızca hesap silinince (ON DELETE SET NULL) boşalabilir.
  if tg_op = 'UPDATE' and new.created_by is not null then
    new.created_by := old.created_by;
  end if;
  if tg_op = 'UPDATE' then
    new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  end if;
  return new;
end;
$$;
create trigger expenses_check before insert or update on public.expenses
  for each row execute function public.check_expense();

create or replace function public.on_expense_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  name  text;
begin
  if actor is null then
    return new;
  end if;
  select display_name into name from public.profiles where id = actor;
  name := coalesce(name, 'Partnerin');
  perform public.add_partner_activity(actor, 'expense',
    case when new.kind = 'odeme' then '🤝 ' || name || ' hesaplaşma ödemesi ekledi' else '💸 ' || name || ' harcama ekledi' end,
    new.description || ' · ' || to_char(new.amount, 'FM999G999G990D00') || ' TL', jsonb_build_object('id', new.id));
  return new;
end;
$$;
create trigger expenses_notify after insert on public.expenses
  for each row execute function public.on_expense_change();

alter publication supabase_realtime add table public.question_answers, public.expenses;

-- Verilerimi indir
alter function public.export_my_data() rename to export_my_data_v4;
revoke all on function public.export_my_data_v4() from public, anon, authenticated;

create or replace function public.export_my_data()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with cid as (select couple_id as id from public.profiles where id = auth.uid())
  select public.export_my_data_v4() || jsonb_build_object(
    'gunun_sorusu_cevaplarim', coalesce((select jsonb_agg(jsonb_build_object('gun', answer_date, 'soru_no', question_index, 'cevap', answer) order by answer_date)
                                  from public.question_answers where user_id = auth.uid()), '[]'),
    'harcamalar', coalesce((select jsonb_agg(jsonb_build_object('tur', kind, 'aciklama', description, 'tutar', amount, 'kategori', category,
                                  'odeyen', case when paid_by = auth.uid() then 'ben' else 'eşim' end, 'odeyenin_payi', payer_share, 'tarih', spent_on) order by spent_on)
                            from public.expenses where couple_id = (select id from cid)), '[]')
  );
$$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

-- Eşin o günü cevapladı mı? (cevabı göstermeden)
create or replace function public.partner_answered(p_date date)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.question_answers
    where couple_id = public.my_couple_id() and user_id <> auth.uid() and answer_date = p_date
  );
$$;
revoke all on function public.partner_answered(date) from public, anon;
grant execute on function public.partner_answered(date) to authenticated;
