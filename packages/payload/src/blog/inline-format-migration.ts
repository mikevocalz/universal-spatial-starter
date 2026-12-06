import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

// Reference migration only. Register after the Journal collections get a
// versioned production baseline. Missing tables must not be marked migrated.
export const addJournalInlineFormatSql = `
  ALTER TABLE "payload"."blog_posts_sections" ADD COLUMN "inline_format" jsonb;
  ALTER TABLE "payload"."_blog_posts_v_version_sections" ADD COLUMN "inline_format" jsonb;
`;

export const removeJournalInlineFormatSql = `
  ALTER TABLE "payload"."_blog_posts_v_version_sections" DROP COLUMN "inline_format";
  ALTER TABLE "payload"."blog_posts_sections" DROP COLUMN "inline_format";
`;

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql.raw(addJournalInlineFormatSql));
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql.raw(removeJournalInlineFormatSql));
}
