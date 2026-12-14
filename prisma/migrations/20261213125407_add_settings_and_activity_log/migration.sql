-- DropForeignKey
ALTER TABLE "audit_logs" DROP CONSTRAINT "audit_logs_user_id_fkey";

-- AlterTable
ALTER TABLE "audit_logs" ADD COLUMN     "action_kind" TEXT NOT NULL DEFAULT 'UPDATE',
ADD COLUMN     "actor_email" TEXT,
ADD COLUMN     "actor_name" TEXT,
ADD COLUMN     "actor_role" TEXT,
ADD COLUMN     "after_data" JSONB,
ADD COLUMN     "before_data" JSONB,
ADD COLUMN     "changed_fields" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "channel" TEXT NOT NULL DEFAULT 'DESKTOP',
ADD COLUMN     "entity_label" TEXT,
ADD COLUMN     "entity_type" TEXT,
ADD COLUMN     "ip_address" TEXT,
ADD COLUMN     "module" TEXT NOT NULL DEFAULT 'SYSTEM',
ADD COLUMN     "project_code" TEXT,
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "request_path" TEXT,
ADD COLUMN     "severity" TEXT NOT NULL DEFAULT 'INFO',
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'SUCCESS',
ADD COLUMN     "summary" TEXT,
ADD COLUMN     "user_agent" TEXT,
ALTER COLUMN "user_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "department" TEXT,
ADD COLUMN     "job_title" TEXT,
ADD COLUMN     "last_login_at" TIMESTAMP(3),
ADD COLUMN     "phone" TEXT;

-- CreateTable
CREATE TABLE "system_settings" (
    "id" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "description" TEXT,
    "updated_by_id" TEXT,
    "updated_by_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_configs" (
    "id" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "href" TEXT,
    "icon" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "allowed_roles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "metadata" JSONB,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menu_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permission_policies" (
    "id" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "module" TEXT NOT NULL,
    "actions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "can_view_cost" BOOLEAN NOT NULL DEFAULT false,
    "max_approve_amount" DECIMAL(16,2),
    "notes" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "role_permission_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delegation_rules" (
    "id" TEXT NOT NULL,
    "delegator_id" TEXT NOT NULL,
    "delegatee_id" TEXT NOT NULL,
    "project_id" TEXT,
    "scope" TEXT NOT NULL,
    "max_amount" DECIMAL(16,2),
    "valid_from" TIMESTAMP(3) NOT NULL,
    "valid_to" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "delegation_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_templates" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "work_type" TEXT,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL DEFAULT '1.0',
    "items" JSONB NOT NULL DEFAULT '[]',
    "effective_date" TIMESTAMP(3),
    "approved_by" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workflow_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "master_data_items" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "metadata" JSONB,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "master_data_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "system_settings_group_idx" ON "system_settings"("group");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_group_key_key" ON "system_settings"("group", "key");

-- CreateIndex
CREATE INDEX "menu_configs_scope_sort_order_idx" ON "menu_configs"("scope", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "menu_configs_scope_code_key" ON "menu_configs"("scope", "code");

-- CreateIndex
CREATE UNIQUE INDEX "role_permission_policies_role_module_key" ON "role_permission_policies"("role", "module");

-- CreateIndex
CREATE INDEX "delegation_rules_delegatee_id_is_active_idx" ON "delegation_rules"("delegatee_id", "is_active");

-- CreateIndex
CREATE INDEX "workflow_templates_kind_work_type_is_active_idx" ON "workflow_templates"("kind", "work_type", "is_active");

-- CreateIndex
CREATE INDEX "master_data_items_category_is_active_sort_order_idx" ON "master_data_items"("category", "is_active", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "master_data_items_category_code_key" ON "master_data_items"("category", "code");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "audit_logs_module_created_at_idx" ON "audit_logs"("module", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_status_severity_created_at_idx" ON "audit_logs"("status", "severity", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_action_created_at_idx" ON "audit_logs"("action", "created_at");

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
