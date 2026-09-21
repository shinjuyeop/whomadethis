-- DB changes commit before object deletion. The outbox survives browser/network failures.
create table public.review_image_cleanup (
  storage_path text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  not_before timestamptz not null,
  created_at timestamptz not null default now()
);
create index review_image_cleanup_due_idx
  on public.review_image_cleanup(user_id, not_before);
create index review_photos_storage_path_idx on public.review_photos(storage_path);
alter table public.review_image_cleanup enable row level security;
revoke all on public.review_image_cleanup from public, anon, authenticated;
grant select on public.review_image_cleanup to authenticated;
create policy "Owners can read their image cleanup jobs"
on public.review_image_cleanup for select to authenticated
using (user_id = (select auth.uid()));

-- Recover orphan objects left by earlier uploads, with a grace period for
-- uploads still in progress while the migration is applied.
insert into public.review_image_cleanup(storage_path, user_id, not_before)
select object.name, owner.id, now() + interval '24 hours'
from storage.objects as object
join auth.users as owner on owner.id::text = split_part(object.name, '/', 1)
where object.bucket_id = 'review-images'
  and not exists (select 1 from public.review_photos where storage_path = object.name);

-- Reserve before uploading: even a closed tab leaves a durable cleanup job.
create function public.reserve_review_image_upload(p_review_id uuid, p_storage_path text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null
    or split_part(p_storage_path, '/', 1) <> (select auth.uid()::text)
    or split_part(p_storage_path, '/', 2) <> p_review_id::text
    or p_storage_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(webp|jpg|png)$'
    or not exists (
      select 1 from public.reviews where id = p_review_id and user_id = (select auth.uid())
    ) then
    raise exception 'Invalid image upload reservation' using errcode = '42501';
  end if;
  if exists (select 1 from public.review_photos where storage_path = p_storage_path)
    or exists (select 1 from storage.objects where bucket_id = 'review-images' and name = p_storage_path) then
    raise exception 'Image path already exists' using errcode = '23505';
  end if;
  insert into public.review_image_cleanup(storage_path, user_id, not_before)
  values (p_storage_path, (select auth.uid()), now() + interval '24 hours');
end;
$$;

create function public.complete_review_image_upload()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Lock the reservation so an expired/cancelled upload cannot attach a file
  -- that a cleanup client has already selected for removal.
  perform 1 from public.review_image_cleanup
  where storage_path = new.storage_path
    and user_id = (select auth.uid()) and not_before > now()
  for update;
  if not found
    or split_part(new.storage_path, '/', 2) <> new.review_id::text
    or not exists (
      select 1 from public.reviews
      where id = new.review_id and user_id = (select auth.uid())
    )
    or not exists (
      select 1 from storage.objects
      where bucket_id = 'review-images' and name = new.storage_path
        and owner_id = (select auth.uid()::text)
    ) then
    raise exception 'Valid upload reservation and owned image required' using errcode = '42501';
  end if;
  delete from public.review_image_cleanup where storage_path = new.storage_path;
  return new;
end;
$$;
create trigger review_photos_complete_upload
before insert on public.review_photos
for each row execute function public.complete_review_image_upload();

create function public.enqueue_review_image_cleanup()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  -- The parent review may already be gone during ON DELETE CASCADE.
  -- Paths can still contain a pre-deduplication review id, so use the owner folder.
  select id into v_owner from auth.users
  where id::text = split_part(old.storage_path, '/', 1);
  if v_owner is not null then
    insert into public.review_image_cleanup(storage_path, user_id, not_before)
    values (old.storage_path, v_owner, now())
    on conflict (storage_path) do update set not_before = excluded.not_before;
  end if;
  return old;
end;
$$;
create trigger review_photos_enqueue_cleanup
after delete on public.review_photos
for each row execute function public.enqueue_review_image_cleanup();

create function public.cancel_review_image_upload(p_storage_path text)
returns void language sql security definer set search_path = '' as $$
  update public.review_image_cleanup set not_before = now()
  where storage_path = p_storage_path and user_id = (select auth.uid());
$$;

create function public.list_review_image_cleanup()
returns table (storage_path text)
language sql security invoker set search_path = '' as $$
  select job.storage_path from public.review_image_cleanup as job
  where job.user_id = (select auth.uid()) and job.not_before <= now()
    and not exists (select 1 from public.review_photos as photo where photo.storage_path = job.storage_path)
  order by job.not_before, job.storage_path limit 50;
$$;

create function public.finish_review_image_cleanup(p_paths text[])
returns void language sql security definer set search_path = '' as $$
  -- Storage may report success with an empty result when RLS denies removal.
  -- Only acknowledge objects that are actually absent.
  delete from public.review_image_cleanup as job
  where job.storage_path = any(p_paths) and job.user_id = (select auth.uid())
    and job.not_before <= now()
    and not exists (
      select 1 from storage.objects where bucket_id = 'review-images' and name = job.storage_path
    );
$$;

revoke all on function public.reserve_review_image_upload(uuid, text),
  public.complete_review_image_upload(), public.enqueue_review_image_cleanup(),
  public.cancel_review_image_upload(text), public.list_review_image_cleanup(),
  public.finish_review_image_cleanup(text[]) from public, anon, authenticated;
grant execute on function public.reserve_review_image_upload(uuid, text),
  public.cancel_review_image_upload(text), public.list_review_image_cleanup(),
  public.finish_review_image_cleanup(text[]) to authenticated;

drop policy "Review authors can upload review images" on storage.objects;
create policy "Review authors can upload review images"
on storage.objects for insert to authenticated with check (
  bucket_id = 'review-images' and owner_id = (select auth.uid()::text)
  and exists (
    select 1 from public.review_image_cleanup as job
    where job.storage_path = name and job.user_id = (select auth.uid()) and job.not_before > now()
  )
);

drop policy "Review authors can delete review images" on storage.objects;
create policy "Review authors can delete review images"
on storage.objects for delete to authenticated using (
  bucket_id = 'review-images'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and not exists (select 1 from public.review_photos where storage_path = name)
  and exists (
    select 1 from public.review_image_cleanup as job
    where job.storage_path = name and job.user_id = (select auth.uid()) and job.not_before <= now()
  )
);
