ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS image_data bytea;

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS image_content_type varchar(32);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'products_image_data_valid'
          AND conrelid = 'public.products'::regclass
    ) THEN
        ALTER TABLE public.products
            ADD CONSTRAINT products_image_data_valid CHECK (
                (image_data IS NULL AND image_content_type IS NULL) OR
                (image_data IS NOT NULL AND image_content_type IS NOT NULL AND
                 image_content_type IN ('image/jpeg', 'image/png', 'image/webp'))
            );
    END IF;
END;
$$;
