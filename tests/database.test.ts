import { readFile, readdir } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const owner = '11111111-1111-4111-8111-111111111111'
const other = '22222222-2222-4222-8222-222222222222'
let db: PGlite

async function asUser(id = owner) {
  await db.exec('reset role; set role authenticated;')
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id])
}

async function createReview(content = 'original', name = '테스트 장소') {
  const { rows } = await db.query<{ restaurant_id: string; review_id: string }>(
    `select * from public.create_visit_review($1, null, '서울시 테스트로 1', null, 37.5, 127.0, null, 4.5, $2, '2026-09-20')`,
    [name, content],
  )
  return rows[0]
}

async function upload(reviewId: string, userId = owner) {
  const path = `${userId}/${reviewId}/${randomUUID()}.webp`
  await db.query('select public.reserve_review_image_upload($1, $2)', [
    reviewId,
    path,
  ])
  // Simulate Storage's successful object creation using the real INSERT policy.
  await db.query(
    "insert into storage.objects(bucket_id, name, owner_id) values ('review-images', $1, $2)",
    [path, userId],
  )
  return path
}

async function attach(reviewId: string, path: string, order = 0) {
  await db.query(
    'insert into public.review_photos(review_id, storage_path, sort_order) values ($1, $2, $3)',
    [reviewId, path, order],
  )
}

async function cleanupPaths() {
  return (
    await db.query<{ storage_path: string }>(
      'select * from public.list_review_image_cleanup()',
    )
  ).rows.map((row) => row.storage_path)
}

beforeAll(async () => {
  db = new PGlite()
  // Only Supabase-managed auth/storage scaffolding is stubbed. All app tables,
  // functions, triggers and RLS policies come from the real migration history.
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; create schema storage; create schema extensions;
    grant usage on schema public, auth, storage to anon, authenticated;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner_id text, unique(bucket_id, name));
    alter table storage.objects enable row level security;
    grant select, insert, delete on storage.objects to authenticated;
    create function storage.foldername(name text) returns text[] language sql immutable as $$
      select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1)-1];
    $$;
    create function storage.filename(name text) returns text language sql immutable as $$
      select split_part(name, '/', -1);
    $$;
    create function storage.extension(name text) returns text language sql immutable as $$
      select split_part(storage.filename(name), '.', -1);
    $$;
  `)
  const directory = new URL('../supabase/migrations/', import.meta.url)
  for (const file of (await readdir(directory))
    .filter((file) => file.endsWith('.sql'))
    .sort()) {
    let sql = await readFile(new URL(file, directory), 'utf8')
    // PGlite has core gen_random_uuid(), but not the unused pgcrypto extension.
    sql = sql.replace(
      'create extension if not exists pgcrypto with schema extensions;',
      '',
    )
    await db.exec(`begin;\n${sql}\ncommit;`)
  }
  await db.query('insert into auth.users(id) values ($1), ($2)', [owner, other])
})

beforeEach(async () => {
  await db.exec(
    'reset role; truncate public.restaurants, public.reviews, public.review_photos, public.review_image_cleanup, private.naver_api_usage, storage.objects cascade;',
  )
  await asUser()
})

afterAll(async () => {
  await db?.close()
})

describe('review data integrity and storage RLS', () => {
  it('rejects duplicate creation without overwriting content, but permits another author', async () => {
    await createReview()
    await expect(createReview('replacement')).rejects.toMatchObject({
      code: '23505',
      message: 'REVIEW_ALREADY_EXISTS',
    })
    expect(
      (await db.query('select content, rating from public.reviews')).rows,
    ).toEqual([{ content: 'original', rating: '4.5' }])
    await asUser(other)
    await createReview('another author')
    expect((await db.query('select id from public.reviews')).rows).toHaveLength(
      2,
    )
  })

  it('rolls back the deletion queue with a failed DB transaction and cleans after commit', async () => {
    const { review_id } = await createReview()
    const path = await upload(review_id)
    await attach(review_id, path)
    await db.exec('begin;')
    await db.query('delete from public.reviews where id = $1', [review_id])
    expect(await cleanupPaths()).toEqual([path])
    await db.exec('rollback;')
    expect(await cleanupPaths()).toEqual([])
    expect(
      (await db.query('select id from public.review_photos')).rows,
    ).toHaveLength(1)
    expect(
      (await db.query('select name from storage.objects')).rows,
    ).toHaveLength(1)

    await db.query('delete from public.reviews where id = $1', [review_id])
    expect(await cleanupPaths()).toEqual([path])
    // Do not acknowledge a removal that Storage silently denied or hasn't done yet.
    await db.query('select public.finish_review_image_cleanup($1)', [[path]])
    expect(await cleanupPaths()).toEqual([path])
    await db.query('delete from storage.objects where name = $1', [path])
    expect((await db.query('select name from storage.objects')).rows).toEqual(
      [],
    )
    await db.query('select public.finish_review_image_cleanup($1)', [[path]])
    expect(await cleanupPaths()).toEqual([])
  })

  it('can remove an upload whose metadata insert failed, without harming existing photos', async () => {
    const { review_id } = await createReview()
    const original = await upload(review_id)
    await attach(review_id, original)
    const failed = await upload(review_id)
    await expect(attach(review_id, failed)).rejects.toMatchObject({
      code: '23505',
    })
    await db.query('select public.cancel_review_image_upload($1)', [failed])
    expect(await cleanupPaths()).toEqual([failed])
    await db.query('delete from storage.objects where name = $1', [failed])
    expect((await db.query('select name from storage.objects')).rows).toEqual([
      { name: original },
    ])
  })

  it('keeps a committed photo when its response is lost and cancellation is retried', async () => {
    const { review_id } = await createReview()
    const path = await upload(review_id)
    await attach(review_id, path)
    await db.query('select public.cancel_review_image_upload($1)', [path])
    await db.query('delete from storage.objects where name = $1', [path])
    expect(await cleanupPaths()).toEqual([])
    expect((await db.query('select name from storage.objects')).rows).toEqual([
      { name: path },
    ])
  })

  it('blocks another user from reserving, attaching or deleting the owner image', async () => {
    const { review_id } = await createReview()
    const path = await upload(review_id)
    await db.query('select public.cancel_review_image_upload($1)', [path])
    await asUser(other)
    const theirs = await createReview('other')
    await expect(upload(review_id, other)).rejects.toMatchObject({
      code: '42501',
    })
    await expect(attach(theirs.review_id, path)).rejects.toMatchObject({
      code: '42501',
    })
    await db.query('delete from storage.objects where name = $1', [path])
    await db.query('select public.finish_review_image_cleanup($1)', [[path]])
    expect(await cleanupPaths()).toEqual([])
    await asUser()
    expect(await cleanupPaths()).toEqual([path])
    expect(
      (await db.query('select name from storage.objects')).rows,
    ).toHaveLength(1)
  })

  it('expires abandoned uploads and rejects late attachment once cleanup can start', async () => {
    const { review_id } = await createReview()
    const path = await upload(review_id)
    expect(await cleanupPaths()).toEqual([])
    await db.exec(
      "reset role; update public.review_image_cleanup set not_before = now() - interval '1 second';",
    )
    await asUser()
    expect(await cleanupPaths()).toEqual([path])
    await expect(attach(review_id, path)).rejects.toMatchObject({
      code: '42501',
    })
  })

  it('cleans legacy photos whose path contains a review id removed by deduplication', async () => {
    const { review_id } = await createReview()
    const path = await upload(review_id)
    await attach(review_id, path)
    const canonical = await createReview('canonical', '다른 장소')
    // Reproduce the historical deduplication migration's metadata reassignment.
    await db.exec('reset role;')
    await db.query(
      'update public.review_photos set review_id = $1 where storage_path = $2',
      [canonical.review_id, path],
    )
    await asUser()
    await db.query('delete from public.reviews where id = $1', [review_id])
    expect(await cleanupPaths()).toEqual([])
    await db.query('delete from public.reviews where id = $1', [
      canonical.review_id,
    ])
    expect(await cleanupPaths()).toEqual([path])
    await db.query('delete from storage.objects where name = $1', [path])
    expect((await db.query('select name from storage.objects')).rows).toEqual(
      [],
    )
  })

  it('rejects anonymous mutation and quota RPC access', async () => {
    await db.exec('reset role; set role anon;')
    await expect(
      db.query('select * from public.consume_naver_api_quota()'),
    ).rejects.toMatchObject({ code: '42501' })
    await expect(createReview()).rejects.toMatchObject({ code: '42501' })
    await expect(
      db.query('select * from public.list_review_image_cleanup()'),
    ).rejects.toMatchObject({ code: '42501' })
  })
})

describe('shared NAVER quota', () => {
  it('limits one user after 60 requests without limiting another user', async () => {
    // Keep a single statement clock for all calls, independent of minute boundaries.
    const result = await db.query<{ quota: { allowed: boolean } }>(
      'select to_jsonb(public.consume_naver_api_quota()) as quota from generate_series(1, 61)',
    )
    expect(result.rows.filter((row) => row.quota.allowed)).toHaveLength(60)
    expect(result.rows[60].quota).toMatchObject({ allowed: false })
    await asUser(other)
    expect(
      (await db.query('select * from public.consume_naver_api_quota()'))
        .rows[0],
    ).toMatchObject({ allowed: true })
  })

  it('keeps the daily limit across minute changes and resets on the next UTC day', async () => {
    await db.query('select * from public.consume_naver_api_quota()')
    await db.exec(
      "reset role; update private.naver_api_usage set minute_start = now() - interval '2 minutes', day_count = 1000;",
    )
    await asUser()
    expect(
      (await db.query('select * from public.consume_naver_api_quota()'))
        .rows[0],
    ).toMatchObject({ allowed: false })
    await db.exec(
      "reset role; update private.naver_api_usage set day_start = now() - interval '2 days';",
    )
    await asUser()
    expect(
      (await db.query('select * from public.consume_naver_api_quota()'))
        .rows[0],
    ).toMatchObject({ allowed: true })
    await expect(
      db.query('delete from private.naver_api_usage'),
    ).rejects.toMatchObject({ code: '42501' })
  })
})
