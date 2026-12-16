CREATE TYPE "public"."age_band" AS ENUM('18-24', '25-34', '35-54', '55+');--> statement-breakpoint
CREATE TYPE "public"."disability" AS ENUM('none', 'some', 'a_lot', 'cannot');--> statement-breakpoint
CREATE TYPE "public"."member_sex" AS ENUM('female', 'male', 'prefer_not_to_say');--> statement-breakpoint
CREATE TYPE "public"."member_status" AS ENUM('active', 'inactive', 'left');--> statement-breakpoint
CREATE SEQUENCE "public"."member_no_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "member" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_no" text DEFAULT ('TTC-' || lpad(nextval('member_no_seq')::text, 4, '0')) NOT NULL,
	"full_name" text NOT NULL,
	"national_id" text,
	"phone" text,
	"sex" "member_sex" NOT NULL,
	"age_band" "age_band" NOT NULL,
	"disability" "disability" NOT NULL,
	"sub_county_id" uuid NOT NULL,
	"main_site_id" uuid NOT NULL,
	"date_joined" date NOT NULL,
	"status" "member_status" DEFAULT 'active' NOT NULL,
	"consent_given" boolean DEFAULT false NOT NULL,
	"consent_date" date,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_id" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by_id" uuid,
	CONSTRAINT "member_consent_ck" CHECK ("member"."consent_given" = ("member"."consent_date" is not null))
);
--> statement-breakpoint
CREATE TABLE "member_delivery" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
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
	"weight_kg" numeric(12, 2) NOT NULL,
	"weight_method" "weight_method" NOT NULL,
	"delivery_date" date NOT NULL,
	"member_id" uuid NOT NULL,
	"material_id" uuid NOT NULL,
	"rate_kes_per_kg" numeric(12, 2),
	"value_kes" numeric(14, 2),
	"intake_load_id" uuid,
	CONSTRAINT "member_delivery_weight_ck" CHECK ("member_delivery"."weight_kg" > 0),
	CONSTRAINT "member_delivery_deleted_ck" CHECK (not "member_delivery"."is_deleted" or ("member_delivery"."deleted_reason" is not null and length(trim("member_delivery"."deleted_reason")) > 0)),
	CONSTRAINT "member_delivery_rate_ck" CHECK ("member_delivery"."rate_kes_per_kg" is null or "member_delivery"."rate_kes_per_kg" > 0),
	CONSTRAINT "member_delivery_value_ck" CHECK (("member_delivery"."rate_kes_per_kg" is null) = ("member_delivery"."value_kes" is null))
);
--> statement-breakpoint
CREATE TABLE "member_material" (
	"member_id" uuid NOT NULL,
	"material_id" uuid NOT NULL,
	CONSTRAINT "member_material_member_id_material_id_pk" PRIMARY KEY("member_id","material_id")
);
--> statement-breakpoint
CREATE TABLE "member_payment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payment_date" date NOT NULL,
	"member_id" uuid NOT NULL,
	"amount_kes" numeric(14, 2) NOT NULL,
	"method" "payment_method" NOT NULL,
	"reference" text,
	"period_start" date,
	"period_end" date,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_id" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by_id" uuid,
	"is_deleted" boolean DEFAULT false NOT NULL,
	"deleted_reason" text,
	"deleted_at" timestamp with time zone,
	"deleted_by_id" uuid,
	CONSTRAINT "member_payment_amount_ck" CHECK ("member_payment"."amount_kes" > 0),
	CONSTRAINT "member_payment_period_ck" CHECK ("member_payment"."period_start" is null or "member_payment"."period_end" is null or "member_payment"."period_start" <= "member_payment"."period_end"),
	CONSTRAINT "member_payment_deleted_ck" CHECK (not "member_payment"."is_deleted" or ("member_payment"."deleted_reason" is not null and length(trim("member_payment"."deleted_reason")) > 0))
);
--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_sub_county_id_sub_county_id_fk" FOREIGN KEY ("sub_county_id") REFERENCES "public"."sub_county"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_main_site_id_site_id_fk" FOREIGN KEY ("main_site_id") REFERENCES "public"."site"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_created_by_id_app_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_updated_by_id_app_user_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_delivery" ADD CONSTRAINT "member_delivery_site_id_site_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."site"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_delivery" ADD CONSTRAINT "member_delivery_created_by_id_app_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_delivery" ADD CONSTRAINT "member_delivery_updated_by_id_app_user_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_delivery" ADD CONSTRAINT "member_delivery_deleted_by_id_app_user_id_fk" FOREIGN KEY ("deleted_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_delivery" ADD CONSTRAINT "member_delivery_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_delivery" ADD CONSTRAINT "member_delivery_material_id_material_category_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."material_category"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_delivery" ADD CONSTRAINT "member_delivery_intake_load_id_intake_load_id_fk" FOREIGN KEY ("intake_load_id") REFERENCES "public"."intake_load"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_material" ADD CONSTRAINT "member_material_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_material" ADD CONSTRAINT "member_material_material_id_material_category_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."material_category"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_payment" ADD CONSTRAINT "member_payment_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_payment" ADD CONSTRAINT "member_payment_created_by_id_app_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_payment" ADD CONSTRAINT "member_payment_updated_by_id_app_user_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_payment" ADD CONSTRAINT "member_payment_deleted_by_id_app_user_id_fk" FOREIGN KEY ("deleted_by_id") REFERENCES "public"."app_user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "member_no_uq" ON "member" USING btree ("member_no");--> statement-breakpoint
CREATE UNIQUE INDEX "member_national_id_uq" ON "member" USING btree ("national_id") WHERE "member"."national_id" is not null;--> statement-breakpoint
CREATE INDEX "member_name_idx" ON "member" USING btree (lower("full_name"));--> statement-breakpoint
CREATE INDEX "member_site_idx" ON "member" USING btree ("main_site_id");--> statement-breakpoint
CREATE INDEX "member_delivery_date_idx" ON "member_delivery" USING btree ("delivery_date");--> statement-breakpoint
CREATE INDEX "member_delivery_member_idx" ON "member_delivery" USING btree ("member_id","delivery_date");--> statement-breakpoint
CREATE INDEX "member_delivery_site_idx" ON "member_delivery" USING btree ("site_id","delivery_date");--> statement-breakpoint
CREATE INDEX "member_payment_member_idx" ON "member_payment" USING btree ("member_id","payment_date");--> statement-breakpoint
CREATE INDEX "member_payment_date_idx" ON "member_payment" USING btree ("payment_date");