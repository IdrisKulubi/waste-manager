CREATE TYPE "public"."payment_method" AS ENUM('cash', 'mpesa', 'bank');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('paid', 'pending');--> statement-breakpoint
CREATE TABLE "sale" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sale_date" date NOT NULL,
	"buyer_id" uuid NOT NULL,
	"reference_no" text,
	"payment_status" "payment_status" NOT NULL,
	"payment_method" "payment_method",
	"total_kes" numeric(14, 2) NOT NULL,
	"site_id" uuid NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_id" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by_id" uuid,
	"is_deleted" boolean DEFAULT false NOT NULL,
	"deleted_reason" text,
	"deleted_at" timestamp with time zone,
	"deleted_by_id" uuid,
	CONSTRAINT "sale_total_ck" CHECK ("sale"."total_kes" >= 0),
	CONSTRAINT "sale_paid_method_ck" CHECK ("sale"."payment_status" <> 'paid' or "sale"."payment_method" is not null),
	CONSTRAINT "sale_deleted_ck" CHECK (not "sale"."is_deleted" or ("sale"."deleted_reason" is not null and length(trim("sale"."deleted_reason")) > 0))
);
--> statement-breakpoint
CREATE TABLE "sale_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sale_id" uuid NOT NULL,
	"material_id" uuid NOT NULL,
	"weight_kg" numeric(12, 2) NOT NULL,
	"price_kes_per_kg" numeric(12, 2) NOT NULL,
	"line_total_kes" numeric(14, 2) NOT NULL,
	CONSTRAINT "sale_line_weight_ck" CHECK ("sale_line"."weight_kg" > 0),
	CONSTRAINT "sale_line_price_ck" CHECK ("sale_line"."price_kes_per_kg" > 0)
);
--> statement-breakpoint
CREATE TABLE "sorting_batch" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sort_date" date NOT NULL,
	"intake_load_id" uuid,
	"residual_kg" numeric(12, 2) DEFAULT '0' NOT NULL,
	"residual_method" "weight_method",
	"site_id" uuid NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_id" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by_id" uuid,
	"is_deleted" boolean DEFAULT false NOT NULL,
	"deleted_reason" text,
	"deleted_at" timestamp with time zone,
	"deleted_by_id" uuid,
	CONSTRAINT "sorting_batch_residual_ck" CHECK ("sorting_batch"."residual_kg" >= 0 and ("sorting_batch"."residual_kg" = 0 or "sorting_batch"."residual_method" is not null)),
	CONSTRAINT "sorting_batch_deleted_ck" CHECK (not "sorting_batch"."is_deleted" or ("sorting_batch"."deleted_reason" is not null and length(trim("sorting_batch"."deleted_reason")) > 0))
);
--> statement-breakpoint
CREATE TABLE "sorting_line" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"material_id" uuid NOT NULL,
	"weight_kg" numeric(12, 2) NOT NULL,
	"weight_method" "weight_method" NOT NULL,
	CONSTRAINT "sorting_line_weight_ck" CHECK ("sorting_line"."weight_kg" > 0)
);
--> statement-breakpoint
ALTER TABLE "sale" ADD CONSTRAINT "sale_buyer_id_buyer_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."buyer"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale" ADD CONSTRAINT "sale_site_id_site_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."site"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale" ADD CONSTRAINT "sale_created_by_id_app_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale" ADD CONSTRAINT "sale_updated_by_id_app_user_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale" ADD CONSTRAINT "sale_deleted_by_id_app_user_id_fk" FOREIGN KEY ("deleted_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_line" ADD CONSTRAINT "sale_line_sale_id_sale_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sale"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_line" ADD CONSTRAINT "sale_line_material_id_material_category_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."material_category"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sorting_batch" ADD CONSTRAINT "sorting_batch_intake_load_id_intake_load_id_fk" FOREIGN KEY ("intake_load_id") REFERENCES "public"."intake_load"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sorting_batch" ADD CONSTRAINT "sorting_batch_site_id_site_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."site"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sorting_batch" ADD CONSTRAINT "sorting_batch_created_by_id_app_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sorting_batch" ADD CONSTRAINT "sorting_batch_updated_by_id_app_user_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sorting_batch" ADD CONSTRAINT "sorting_batch_deleted_by_id_app_user_id_fk" FOREIGN KEY ("deleted_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sorting_line" ADD CONSTRAINT "sorting_line_batch_id_sorting_batch_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."sorting_batch"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sorting_line" ADD CONSTRAINT "sorting_line_material_id_material_category_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."material_category"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sale_site_date_idx" ON "sale" USING btree ("site_id","sale_date");--> statement-breakpoint
CREATE INDEX "sale_buyer_idx" ON "sale" USING btree ("buyer_id","sale_date");--> statement-breakpoint
CREATE UNIQUE INDEX "sale_line_material_uq" ON "sale_line" USING btree ("sale_id","material_id");--> statement-breakpoint
CREATE INDEX "sale_line_material_idx" ON "sale_line" USING btree ("material_id");--> statement-breakpoint
CREATE INDEX "sorting_batch_site_date_idx" ON "sorting_batch" USING btree ("site_id","sort_date");--> statement-breakpoint
CREATE INDEX "sorting_batch_date_idx" ON "sorting_batch" USING btree ("sort_date");--> statement-breakpoint
CREATE UNIQUE INDEX "sorting_line_material_uq" ON "sorting_line" USING btree ("batch_id","material_id");--> statement-breakpoint
CREATE INDEX "sorting_line_material_idx" ON "sorting_line" USING btree ("material_id");