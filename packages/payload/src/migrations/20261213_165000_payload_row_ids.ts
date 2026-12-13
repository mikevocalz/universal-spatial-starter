import { sql, type MigrateUpArgs } from '@payloadcms/db-postgres';

// Keep existing tables, grants, custom fields and outgoing foreign keys intact.
// The Journal, product Bento and material rail can be installed independently
// of the baseline. A generated table rebuild would omit their extra columns.
export const rowIdSQL = `
DO $rows$
DECLARE
  item text;
  child text;
  pk text;
  fk text;
  fk_definition text;
BEGIN
  FOREACH item IN ARRAY ARRAY[
    'wishlists_items',
    'pages_blocks_bento',
    'pages_blocks_bento_modules',
    'pages_blocks_content',
    'pages_blocks_media_block',
    'pages_blocks_cta',
    'pages_blocks_product_rail',
    'pages_blocks_model',
    'products_variants',
    'products_gallery',
    'products_material_mappings',
    'products_blocks_content',
    'products_blocks_media_block',
    'products_blocks_cta',
    'products_blocks_model',
    'spatial_models_material_slots',
    'spatial_models_animation_clips',
    'room_projects_placements',
    'membership_plans_features',
    'showroom_rooms_tour',
    'quotes_lines',
    'payload_jobs_log',
    'blog_posts_sections',
    'pages_blocks_material_rail',
    'products_blocks_bento',
    'products_blocks_bento_modules'
  ] LOOP
    IF to_regclass(format('payload.%I', item)) IS NULL THEN
      IF item IN ('blog_posts_sections','products_blocks_bento','products_blocks_bento_modules','pages_blocks_material_rail') THEN
        CONTINUE;
      END IF;
      RAISE EXCEPTION 'Missing required Payload table %', item;
    END IF;
    EXECUTE format('LOCK TABLE payload.%I IN ACCESS EXCLUSIVE MODE', item);
    SELECT conname INTO STRICT pk FROM pg_constraint
      WHERE conrelid = format('payload.%I', item)::regclass AND contype = 'p'
        AND pg_get_constraintdef(oid) = 'PRIMARY KEY (id)';
    IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_schema = 'payload'
      AND table_name = item AND column_name = 'id' AND data_type = 'character varying') THEN
      RAISE EXCEPTION 'Expected a legacy varchar row id on %', item;
    END IF;

    child := NULL;
    IF item IN ('pages_blocks_bento', 'products_blocks_bento') THEN
      child := item || '_modules';
      SELECT conname, pg_get_constraintdef(oid) INTO STRICT fk, fk_definition FROM pg_constraint
        WHERE conrelid = format('payload.%I',child)::regclass AND contype = 'f'
          AND confrelid = format('payload.%I',item)::regclass;
      EXECUTE format('ALTER TABLE payload.%I DROP CONSTRAINT %I', child, fk);
    END IF;

    EXECUTE format('ALTER TABLE payload.%I DROP CONSTRAINT %I', item, pk);
    EXECUTE format('ALTER TABLE payload.%I RENAME COLUMN id TO _uuid', item);
    EXECUTE format('ALTER TABLE payload.%I ALTER COLUMN _uuid DROP NOT NULL, ADD COLUMN id serial PRIMARY KEY', item);

    IF child IS NOT NULL THEN
      EXECUTE format('ALTER TABLE payload.%I ADD COLUMN new_parent integer', child);
      EXECUTE format('UPDATE payload.%I m SET new_parent = p.id FROM payload.%I p WHERE p._uuid = m._parent_id', child, item);
      -- NOT NULL rejects any unmapped child. Preserve the original index and FK actions.
      EXECUTE format('ALTER TABLE payload.%I ALTER COLUMN _parent_id TYPE integer USING new_parent', child);
      EXECUTE format('ALTER TABLE payload.%I DROP COLUMN new_parent, ADD CONSTRAINT %I %s', child, fk, fk_definition);
    END IF;
    -- Payload arrays scope UUIDs to the parent. Block tables also have a path.
    IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_schema = 'payload'
      AND table_name = item AND column_name = '_path') THEN
      EXECUTE format('CREATE UNIQUE INDEX %I ON payload.%I (_parent_id, _uuid)', item || '_parent_uuid_idx', item);
    END IF;
  END LOOP;
END
$rows$;
`;

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql.raw(rowIdSQL));
}

export async function down(): Promise<void> {
  throw new Error('Restore a pre-upgrade backup. Public row IDs can now repeat across different parents.');
}
