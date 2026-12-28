CREATE TYPE "public"."bank_change_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."booking_kind" AS ENUM('demo', 'centre', 'school', 'student');--> statement-breakpoint
CREATE TYPE "public"."booking_status" AS ENUM('new', 'contacted', 'done');--> statement-breakpoint
CREATE TYPE "public"."commission_status" AS ENUM('paid', 'reversed');--> statement-breakpoint
CREATE TYPE "public"."note_review" AS ENUM('processing', 'in_review', 'live', 'sent_back', 'rejected', 'failed');--> statement-breakpoint
CREATE TYPE "public"."note_source" AS ENUM('admin', 'centre', 'ambassador');--> statement-breakpoint
CREATE TYPE "public"."partner_kind" AS ENUM('centre', 'ambassador');--> statement-breakpoint
CREATE TYPE "public"."partner_role" AS ENUM('owner', 'tutor');--> statement-breakpoint
CREATE TYPE "public"."partner_status" AS ENUM('invited', 'setting_up', 'live', 'paused');--> statement-breakpoint
CREATE TYPE "public"."study_path" AS ENUM('university', 'jamb', 'professional');--> statement-breakpoint
CREATE TABLE "commissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner_id" uuid NOT NULL,
	"payment_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"amount_naira" integer NOT NULL,
	"status" "commission_status" DEFAULT 'paid' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "commissions_payment_id_unique" UNIQUE("payment_id")
);
--> statement-breakpoint
ALTER TABLE "commissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "discounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"label" text NOT NULL,
	"percent_off" integer,
	"naira_off" integer,
	"path" "study_path",
	"starts_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone,
	"max_uses" integer,
	"first_payment_only" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "discounts_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "discounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "exam_diets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"name" text NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "exam_diets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "partner_bank_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner_id" uuid NOT NULL,
	"bank_name" text NOT NULL,
	"bank_code" text NOT NULL,
	"account_number" text NOT NULL,
	"account_name" text NOT NULL,
	"requested_by" uuid,
	"status" "bank_change_status" DEFAULT 'pending' NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "partner_bank_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "partner_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token" text NOT NULL,
	"partner_id" uuid NOT NULL,
	"email" text,
	"role" "partner_role" NOT NULL,
	"stages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "partner_invites_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "partner_invites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "partner_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"partner_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "partner_role" NOT NULL,
	"stages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"last_seen_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "partner_members" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "partners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "partner_kind" NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"logo_url" text,
	"area" text,
	"phone" text,
	"social" text,
	"stages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"institution_id" uuid,
	"contact_name" text,
	"contact_email" text,
	"commission_naira" integer DEFAULT 500 NOT NULL,
	"status" "partner_status" DEFAULT 'invited' NOT NULL,
	"paused_reason" text,
	"paystack_subaccount" text,
	"bank_name" text,
	"bank_code" text,
	"account_last4" text,
	"account_name" text,
	"agreed_at" timestamp with time zone,
	"link_opens" integer DEFAULT 0 NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "partners_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "partners" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "session_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "booking_kind" NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"organisation" text,
	"role" text,
	"interest" text,
	"preferred_date" date,
	"preferred_time" text,
	"message" text,
	"status" "booking_status" DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "session_bookings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "admin_invites" ADD COLUMN "stages" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "card_decks" ADD COLUMN "source" "note_source" DEFAULT 'admin' NOT NULL;--> statement-breakpoint
ALTER TABLE "card_decks" ADD COLUMN "partner_id" uuid;--> statement-breakpoint
ALTER TABLE "card_decks" ADD COLUMN "review_status" "note_review";--> statement-breakpoint
ALTER TABLE "card_decks" ADD COLUMN "admin_comment" text;--> statement-breakpoint
ALTER TABLE "card_decks" ADD COLUMN "dupes_removed" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "card_decks" ADD COLUMN "rights_confirmed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "compulsory" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "stage" text;--> statement-breakpoint
ALTER TABLE "institutions" ADD COLUMN "kind" "study_path" DEFAULT 'university' NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "full_price_naira" integer;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "discount_id" uuid;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "discount_naira" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "partner_id" uuid;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "commission_naira" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "premium_plans" ADD COLUMN "path" "study_path" DEFAULT 'university' NOT NULL;--> statement-breakpoint
ALTER TABLE "premium_plans" ADD COLUMN "institution_id" uuid;--> statement-breakpoint
ALTER TABLE "premium_plans" ADD COLUMN "label" text;--> statement-breakpoint
ALTER TABLE "premium_plans" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "path" "study_path";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "stage" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "diet_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "exam_date" date;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "partner_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "partner_source" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "partner_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "share_scores" boolean;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "share_decided_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commissions" ADD CONSTRAINT "commissions_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commissions" ADD CONSTRAINT "commissions_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commissions" ADD CONSTRAINT "commissions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discounts" ADD CONSTRAINT "discounts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_diets" ADD CONSTRAINT "exam_diets_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_bank_changes" ADD CONSTRAINT "partner_bank_changes_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_bank_changes" ADD CONSTRAINT "partner_bank_changes_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_bank_changes" ADD CONSTRAINT "partner_bank_changes_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_invites" ADD CONSTRAINT "partner_invites_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_invites" ADD CONSTRAINT "partner_invites_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_members" ADD CONSTRAINT "partner_members_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_members" ADD CONSTRAINT "partner_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partners" ADD CONSTRAINT "partners_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partners" ADD CONSTRAINT "partners_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "commissions_partner_idx" ON "commissions" USING btree ("partner_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "partner_members_uniq" ON "partner_members" USING btree ("partner_id","user_id");--> statement-breakpoint
CREATE INDEX "partner_members_user_idx" ON "partner_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "bookings_status_idx" ON "session_bookings" USING btree ("status","created_at");--> statement-breakpoint
ALTER TABLE "card_decks" ADD CONSTRAINT "card_decks_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_discount_id_discounts_id_fk" FOREIGN KEY ("discount_id") REFERENCES "public"."discounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "premium_plans" ADD CONSTRAINT "premium_plans_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_diet_id_exam_diets_id_fk" FOREIGN KEY ("diet_id") REFERENCES "public"."exam_diets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payments_partner_idx" ON "payments" USING btree ("partner_id");--> statement-breakpoint
-- Everyone who finished setup before paths existed did it for a university.
UPDATE "users" SET "path" = 'university' WHERE "path" IS NULL AND "onboarded" = true AND "institution_id" IS NOT NULL;
