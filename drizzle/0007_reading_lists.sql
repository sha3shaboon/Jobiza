CREATE TABLE "reading_list" (
	"id" text PRIMARY KEY NOT NULL,
	"sync_seq" bigint,
	"workspace_id" text NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"question" text NOT NULL,
	"status" text DEFAULT 'gathering' NOT NULL,
	"status_detail" text,
	"depth" text DEFAULT 'starter' NOT NULL,
	"queries" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"overview" text,
	"stages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"counts" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reading_list" ADD CONSTRAINT "reading_list_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_list" ADD CONSTRAINT "reading_list_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reading_list_user_idx" ON "reading_list" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "reading_list_sync_seq_idx" ON "reading_list" USING btree ("sync_seq");--> statement-breakpoint
CREATE TRIGGER reading_list_sync_stamp BEFORE INSERT OR UPDATE ON "reading_list" FOR EACH ROW EXECUTE FUNCTION jobiza_sync_stamp();--> statement-breakpoint
CREATE TRIGGER reading_list_sync_tombstone AFTER DELETE ON "reading_list" FOR EACH ROW EXECUTE FUNCTION jobiza_sync_tombstone();
