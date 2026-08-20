import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const migrationsDirectory = resolve(process.cwd(), "supabase", "migrations");
const baseline = readFileSync(
  resolve(migrationsDirectory, "20260818000000_existing_schema_baseline_documentation.sql"),
  "utf8",
);
const runtimeMigration = readFileSync(
  resolve(migrationsDirectory, "20260818000100_booking_runtime.sql"),
  "utf8",
);

describe("Supabase migration contracts", () => {
  it("keeps the existing-schema baseline documentation-only", () => {
    const executableLines = baseline
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("--"));

    expect(executableLines).toEqual([]);
  });

  it("keeps the runtime migration additive and exposes only the required public contracts", () => {
    expect(runtimeMigration).not.toMatch(/\b(drop\s+table|truncate|delete\s+from|disable\s+row)\b/i);
    expect(runtimeMigration).toContain("grant select on table public.services to anon, authenticated");
    expect(runtimeMigration).toContain("using (active = true)");
    expect(runtimeMigration).toContain("create_public_appointment");
    expect(runtimeMigration).toContain("get_available_slots");
    expect(runtimeMigration).toContain("get_public_booking_context");
    expect(runtimeMigration).toContain("get_public_confirmation");
    expect(runtimeMigration).toContain("reschedule_admin_appointment");
    expect(runtimeMigration).toContain("revoke all on function public.create_public_appointment");
    expect(runtimeMigration).toContain("or cardinality(p_service_ids) > 12");
    expect(runtimeMigration).toContain("ld_normalize_brazilian_phone");
    expect(runtimeMigration).toContain("set search_path = pg_catalog, pg_temp");
    expect(runtimeMigration).not.toContain("update public.customers");
  });

  it("uses the existing private admin check and grants only the panel operations", () => {
    expect(runtimeMigration).toContain("private.is_admin()");
    expect(runtimeMigration).not.toContain("public.is_admin()");
    expect(runtimeMigration).toContain("grant select on table\n  public.admin_profiles,\n  public.customers,\n  public.appointment_items\nto authenticated");
    expect(runtimeMigration).toContain("grant select, update on table public.appointments to authenticated");
    expect(runtimeMigration).toContain("grant select, insert, delete on table public.schedule_blocks to authenticated");
    expect(runtimeMigration).toContain("grant insert, update on table public.services to authenticated");
    expect(runtimeMigration).toContain("grant select, insert, update, delete on table public.business_hours to authenticated");
    expect(runtimeMigration).toContain("revoke all on table public.booking_settings from anon, authenticated");

    for (const table of [
      "admin_profiles",
      "business_hours",
      "schedule_blocks",
      "customers",
      "appointments",
      "appointment_items",
    ]) {
      expect(runtimeMigration).not.toMatch(
        new RegExp(`grant\\s+[^;]*on\\s+table\\s+public\\.${table}\\s+to\\s+[^;]*\\banon\\b`, "i"),
      );
    }
  });
});
