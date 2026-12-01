-- manual_migration_add_menu_image.sql
-- Menambahkan kolom image_url (nullable) ke tabel mbg_menus secara idempoten

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'mbg_menus'
          AND column_name = 'image_url'
    ) THEN
        ALTER TABLE "mbg_menus" ADD COLUMN "image_url" TEXT;
        RAISE NOTICE 'Kolom image_url berhasil ditambahkan ke mbg_menus';
    ELSE
        RAISE NOTICE 'Kolom image_url sudah ada di mbg_menus, dilewati';
    END IF;
END $$;
