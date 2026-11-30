// W8: the Inbox (conversations, messages, quotes), consultation slots and push tokens.
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "payload"."enum_conversations_topic" AS ENUM('sales', 'design');
  CREATE TYPE "payload"."enum_conversations_status" AS ENUM('open', 'closed');
  CREATE TYPE "payload"."enum_messages_kind" AS ENUM('text', 'product', 'room', 'quote', 'system');
  CREATE TYPE "payload"."enum_quotes_status" AS ENUM('sent', 'accepted', 'withdrawn');
  CREATE TYPE "payload"."enum_consultation_slots_status" AS ENUM('open', 'booked', 'cancelled');
  CREATE TYPE "payload"."enum_push_tokens_platform" AS ENUM('ios', 'android');
  CREATE TABLE "payload"."conversations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"subject" varchar NOT NULL,
  	"topic" "payload"."enum_conversations_topic" DEFAULT 'sales' NOT NULL,
  	"customer_id" integer NOT NULL,
  	"staff_id" integer,
  	"status" "payload"."enum_conversations_status" DEFAULT 'open' NOT NULL,
  	"last_message_at" timestamp(3) with time zone,
  	"last_message_preview" varchar,
  	"customer_read_at" timestamp(3) with time zone,
  	"staff_read_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."conversations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  CREATE TABLE "payload"."messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"conversation_id" integer NOT NULL,
  	"author_id" integer,
  	"kind" "payload"."enum_messages_kind" DEFAULT 'text' NOT NULL,
  	"body" varchar,
  	"product_id" integer,
  	"quote_id" integer,
  	"room_project_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."messages_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  CREATE TABLE "payload"."quotes_lines" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"variant_id" varchar,
  	"quantity" numeric NOT NULL,
  	"unit_price" numeric NOT NULL
  );
  
  CREATE TABLE "payload"."quotes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"note" varchar,
  	"conversation_id" integer NOT NULL,
  	"customer_id" integer NOT NULL,
  	"staff_id" integer NOT NULL,
  	"status" "payload"."enum_quotes_status" DEFAULT 'sent' NOT NULL,
  	"medusa_draft_order_id" varchar NOT NULL,
  	"medusa_order_id" varchar,
  	"currency_code" varchar NOT NULL,
  	"total" numeric NOT NULL,
  	"room_project_id" integer,
  	"accepted_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."quotes_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  CREATE TABLE "payload"."consultation_slots" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"staff_id" integer NOT NULL,
  	"starts_at" timestamp(3) with time zone NOT NULL,
  	"ends_at" timestamp(3) with time zone NOT NULL,
  	"note" varchar,
  	"customer_note" varchar,
  	"status" "payload"."enum_consultation_slots_status" DEFAULT 'open' NOT NULL,
  	"customer_id" integer,
  	"conversation_id" integer,
  	"fishjam_room_id" varchar,
  	"customer_peer_id" varchar,
  	"staff_peer_id" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."consultation_slots_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  CREATE TABLE "payload"."push_tokens" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"token" varchar NOT NULL,
  	"platform" "payload"."enum_push_tokens_platform" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload"."push_tokens_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"service_accounts_id" integer
  );
  
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "conversations_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "messages_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "quotes_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "consultation_slots_id" integer;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD COLUMN "push_tokens_id" integer;
  ALTER TABLE "payload"."conversations" ADD CONSTRAINT "conversations_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."conversations" ADD CONSTRAINT "conversations_staff_id_users_id_fk" FOREIGN KEY ("staff_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."conversations_rels" ADD CONSTRAINT "conversations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."conversations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."conversations_rels" ADD CONSTRAINT "conversations_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."conversations_rels" ADD CONSTRAINT "conversations_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "payload"."conversations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."messages" ADD CONSTRAINT "messages_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."messages" ADD CONSTRAINT "messages_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "payload"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."messages" ADD CONSTRAINT "messages_quote_id_quotes_id_fk" FOREIGN KEY ("quote_id") REFERENCES "payload"."quotes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."messages" ADD CONSTRAINT "messages_room_project_id_room_projects_id_fk" FOREIGN KEY ("room_project_id") REFERENCES "payload"."room_projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."messages_rels" ADD CONSTRAINT "messages_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."messages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."messages_rels" ADD CONSTRAINT "messages_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."messages_rels" ADD CONSTRAINT "messages_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."quotes_lines" ADD CONSTRAINT "quotes_lines_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "payload"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."quotes" ADD CONSTRAINT "quotes_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "payload"."conversations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."quotes" ADD CONSTRAINT "quotes_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."quotes" ADD CONSTRAINT "quotes_staff_id_users_id_fk" FOREIGN KEY ("staff_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."quotes" ADD CONSTRAINT "quotes_room_project_id_room_projects_id_fk" FOREIGN KEY ("room_project_id") REFERENCES "payload"."room_projects"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."quotes_rels" ADD CONSTRAINT "quotes_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."quotes_rels" ADD CONSTRAINT "quotes_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."quotes_rels" ADD CONSTRAINT "quotes_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."consultation_slots" ADD CONSTRAINT "consultation_slots_staff_id_users_id_fk" FOREIGN KEY ("staff_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."consultation_slots" ADD CONSTRAINT "consultation_slots_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."consultation_slots" ADD CONSTRAINT "consultation_slots_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "payload"."conversations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."consultation_slots_rels" ADD CONSTRAINT "consultation_slots_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."consultation_slots"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."consultation_slots_rels" ADD CONSTRAINT "consultation_slots_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."consultation_slots_rels" ADD CONSTRAINT "consultation_slots_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."push_tokens" ADD CONSTRAINT "push_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "payload"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload"."push_tokens_rels" ADD CONSTRAINT "push_tokens_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "payload"."push_tokens"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."push_tokens_rels" ADD CONSTRAINT "push_tokens_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "payload"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."push_tokens_rels" ADD CONSTRAINT "push_tokens_rels_service_accounts_fk" FOREIGN KEY ("service_accounts_id") REFERENCES "payload"."service_accounts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "conversations_customer_idx" ON "payload"."conversations" USING btree ("customer_id");
  CREATE INDEX "conversations_staff_idx" ON "payload"."conversations" USING btree ("staff_id");
  CREATE INDEX "conversations_last_message_at_idx" ON "payload"."conversations" USING btree ("last_message_at");
  CREATE INDEX "conversations_updated_at_idx" ON "payload"."conversations" USING btree ("updated_at");
  CREATE INDEX "conversations_created_at_idx" ON "payload"."conversations" USING btree ("created_at");
  CREATE INDEX "conversations_rels_order_idx" ON "payload"."conversations_rels" USING btree ("order");
  CREATE INDEX "conversations_rels_parent_idx" ON "payload"."conversations_rels" USING btree ("parent_id");
  CREATE INDEX "conversations_rels_path_idx" ON "payload"."conversations_rels" USING btree ("path");
  CREATE INDEX "conversations_rels_users_id_idx" ON "payload"."conversations_rels" USING btree ("users_id");
  CREATE INDEX "conversations_rels_service_accounts_id_idx" ON "payload"."conversations_rels" USING btree ("service_accounts_id");
  CREATE INDEX "messages_conversation_idx" ON "payload"."messages" USING btree ("conversation_id");
  CREATE INDEX "messages_author_idx" ON "payload"."messages" USING btree ("author_id");
  CREATE INDEX "messages_product_idx" ON "payload"."messages" USING btree ("product_id");
  CREATE INDEX "messages_quote_idx" ON "payload"."messages" USING btree ("quote_id");
  CREATE INDEX "messages_room_project_idx" ON "payload"."messages" USING btree ("room_project_id");
  CREATE INDEX "messages_updated_at_idx" ON "payload"."messages" USING btree ("updated_at");
  CREATE INDEX "messages_created_at_idx" ON "payload"."messages" USING btree ("created_at");
  CREATE INDEX "messages_rels_order_idx" ON "payload"."messages_rels" USING btree ("order");
  CREATE INDEX "messages_rels_parent_idx" ON "payload"."messages_rels" USING btree ("parent_id");
  CREATE INDEX "messages_rels_path_idx" ON "payload"."messages_rels" USING btree ("path");
  CREATE INDEX "messages_rels_users_id_idx" ON "payload"."messages_rels" USING btree ("users_id");
  CREATE INDEX "messages_rels_service_accounts_id_idx" ON "payload"."messages_rels" USING btree ("service_accounts_id");
  CREATE INDEX "quotes_lines_order_idx" ON "payload"."quotes_lines" USING btree ("_order");
  CREATE INDEX "quotes_lines_parent_id_idx" ON "payload"."quotes_lines" USING btree ("_parent_id");
  CREATE INDEX "quotes_conversation_idx" ON "payload"."quotes" USING btree ("conversation_id");
  CREATE INDEX "quotes_customer_idx" ON "payload"."quotes" USING btree ("customer_id");
  CREATE INDEX "quotes_staff_idx" ON "payload"."quotes" USING btree ("staff_id");
  CREATE UNIQUE INDEX "quotes_medusa_draft_order_id_idx" ON "payload"."quotes" USING btree ("medusa_draft_order_id");
  CREATE INDEX "quotes_room_project_idx" ON "payload"."quotes" USING btree ("room_project_id");
  CREATE INDEX "quotes_expires_at_idx" ON "payload"."quotes" USING btree ("expires_at");
  CREATE INDEX "quotes_updated_at_idx" ON "payload"."quotes" USING btree ("updated_at");
  CREATE INDEX "quotes_created_at_idx" ON "payload"."quotes" USING btree ("created_at");
  CREATE INDEX "quotes_rels_order_idx" ON "payload"."quotes_rels" USING btree ("order");
  CREATE INDEX "quotes_rels_parent_idx" ON "payload"."quotes_rels" USING btree ("parent_id");
  CREATE INDEX "quotes_rels_path_idx" ON "payload"."quotes_rels" USING btree ("path");
  CREATE INDEX "quotes_rels_users_id_idx" ON "payload"."quotes_rels" USING btree ("users_id");
  CREATE INDEX "quotes_rels_service_accounts_id_idx" ON "payload"."quotes_rels" USING btree ("service_accounts_id");
  CREATE INDEX "consultation_slots_staff_idx" ON "payload"."consultation_slots" USING btree ("staff_id");
  CREATE INDEX "consultation_slots_starts_at_idx" ON "payload"."consultation_slots" USING btree ("starts_at");
  CREATE INDEX "consultation_slots_customer_idx" ON "payload"."consultation_slots" USING btree ("customer_id");
  CREATE INDEX "consultation_slots_conversation_idx" ON "payload"."consultation_slots" USING btree ("conversation_id");
  CREATE INDEX "consultation_slots_updated_at_idx" ON "payload"."consultation_slots" USING btree ("updated_at");
  CREATE INDEX "consultation_slots_created_at_idx" ON "payload"."consultation_slots" USING btree ("created_at");
  CREATE INDEX "consultation_slots_rels_order_idx" ON "payload"."consultation_slots_rels" USING btree ("order");
  CREATE INDEX "consultation_slots_rels_parent_idx" ON "payload"."consultation_slots_rels" USING btree ("parent_id");
  CREATE INDEX "consultation_slots_rels_path_idx" ON "payload"."consultation_slots_rels" USING btree ("path");
  CREATE INDEX "consultation_slots_rels_users_id_idx" ON "payload"."consultation_slots_rels" USING btree ("users_id");
  CREATE INDEX "consultation_slots_rels_service_accounts_id_idx" ON "payload"."consultation_slots_rels" USING btree ("service_accounts_id");
  CREATE INDEX "push_tokens_user_idx" ON "payload"."push_tokens" USING btree ("user_id");
  CREATE UNIQUE INDEX "push_tokens_token_idx" ON "payload"."push_tokens" USING btree ("token");
  CREATE INDEX "push_tokens_updated_at_idx" ON "payload"."push_tokens" USING btree ("updated_at");
  CREATE INDEX "push_tokens_created_at_idx" ON "payload"."push_tokens" USING btree ("created_at");
  CREATE INDEX "push_tokens_rels_order_idx" ON "payload"."push_tokens_rels" USING btree ("order");
  CREATE INDEX "push_tokens_rels_parent_idx" ON "payload"."push_tokens_rels" USING btree ("parent_id");
  CREATE INDEX "push_tokens_rels_path_idx" ON "payload"."push_tokens_rels" USING btree ("path");
  CREATE INDEX "push_tokens_rels_users_id_idx" ON "payload"."push_tokens_rels" USING btree ("users_id");
  CREATE INDEX "push_tokens_rels_service_accounts_id_idx" ON "payload"."push_tokens_rels" USING btree ("service_accounts_id");
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_conversations_fk" FOREIGN KEY ("conversations_id") REFERENCES "payload"."conversations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_messages_fk" FOREIGN KEY ("messages_id") REFERENCES "payload"."messages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_quotes_fk" FOREIGN KEY ("quotes_id") REFERENCES "payload"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_consultation_slots_fk" FOREIGN KEY ("consultation_slots_id") REFERENCES "payload"."consultation_slots"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_push_tokens_fk" FOREIGN KEY ("push_tokens_id") REFERENCES "payload"."push_tokens"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_conversations_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("conversations_id");
  CREATE INDEX "payload_locked_documents_rels_messages_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("messages_id");
  CREATE INDEX "payload_locked_documents_rels_quotes_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("quotes_id");
  CREATE INDEX "payload_locked_documents_rels_consultation_slots_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("consultation_slots_id");
  CREATE INDEX "payload_locked_documents_rels_push_tokens_id_idx" ON "payload"."payload_locked_documents_rels" USING btree ("push_tokens_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload"."conversations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."conversations_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."messages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."messages_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."quotes_lines" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."quotes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."quotes_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."consultation_slots" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."consultation_slots_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."push_tokens" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload"."push_tokens_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "payload"."conversations" CASCADE;
  DROP TABLE "payload"."conversations_rels" CASCADE;
  DROP TABLE "payload"."messages" CASCADE;
  DROP TABLE "payload"."messages_rels" CASCADE;
  DROP TABLE "payload"."quotes_lines" CASCADE;
  DROP TABLE "payload"."quotes" CASCADE;
  DROP TABLE "payload"."quotes_rels" CASCADE;
  DROP TABLE "payload"."consultation_slots" CASCADE;
  DROP TABLE "payload"."consultation_slots_rels" CASCADE;
  DROP TABLE "payload"."push_tokens" CASCADE;
  DROP TABLE "payload"."push_tokens_rels" CASCADE;
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_conversations_fk";
  
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_messages_fk";
  
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_quotes_fk";
  
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_consultation_slots_fk";
  
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_push_tokens_fk";
  
  DROP INDEX "payload"."payload_locked_documents_rels_conversations_id_idx";
  DROP INDEX "payload"."payload_locked_documents_rels_messages_id_idx";
  DROP INDEX "payload"."payload_locked_documents_rels_quotes_id_idx";
  DROP INDEX "payload"."payload_locked_documents_rels_consultation_slots_id_idx";
  DROP INDEX "payload"."payload_locked_documents_rels_push_tokens_id_idx";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "conversations_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "messages_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "quotes_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "consultation_slots_id";
  ALTER TABLE "payload"."payload_locked_documents_rels" DROP COLUMN "push_tokens_id";
  DROP TYPE "payload"."enum_conversations_topic";
  DROP TYPE "payload"."enum_conversations_status";
  DROP TYPE "payload"."enum_messages_kind";
  DROP TYPE "payload"."enum_quotes_status";
  DROP TYPE "payload"."enum_consultation_slots_status";
  DROP TYPE "payload"."enum_push_tokens_platform";`)
}
