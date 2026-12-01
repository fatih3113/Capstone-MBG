-- manual_migration_add_menu_sasaran.sql
-- Menambahkan kolom sasaran pada tabel mbg_menus secara idempoten

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'mbg_menus'
          AND column_name = 'sasaran'
    ) THEN
        ALTER TABLE "mbg_menus" ADD COLUMN "sasaran" VARCHAR(50);
        RAISE NOTICE 'Kolom sasaran berhasil ditambahkan ke mbg_menus';
    ELSE
        RAISE NOTICE 'Kolom sasaran sudah ada pada mbg_menus, dilewati';
    END IF;
END $$;
