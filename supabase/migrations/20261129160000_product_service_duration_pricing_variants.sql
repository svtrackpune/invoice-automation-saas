BEGIN;

CREATE TABLE IF NOT EXISTS public.product_service_price_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  product_service_id uuid NOT NULL,
  label text NOT NULL,
  duration_value integer NOT NULL CHECK (duration_value > 0),
  duration_unit text NOT NULL CHECK (duration_unit IN ('day','week','month','year')),
  sales_price numeric(14,2) NOT NULL CHECK (sales_price >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_service_price_variants_label_nonempty CHECK (btrim(label) <> ''),
  CONSTRAINT product_service_price_variants_product_label_unique UNIQUE (product_service_id, label),
  CONSTRAINT product_service_price_variants_product_tenant_fk
    FOREIGN KEY (business_id, product_service_id)
    REFERENCES public.products_services(business_id, id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_service_price_variants_product_label_ci
  ON public.product_service_price_variants (product_service_id, lower(label));

CREATE INDEX IF NOT EXISTS idx_product_service_price_variants_business_product
  ON public.product_service_price_variants (business_id, product_service_id, is_active, sort_order);

DROP TRIGGER IF EXISTS trg_product_service_price_variants_updated_at ON public.product_service_price_variants;
CREATE TRIGGER trg_product_service_price_variants_updated_at
BEFORE UPDATE ON public.product_service_price_variants
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.product_service_price_variants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.product_service_price_variants FROM anon, public, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.product_service_price_variants TO authenticated;
GRANT ALL ON TABLE public.product_service_price_variants TO service_role;

DROP POLICY IF EXISTS product_service_price_variants_read ON public.product_service_price_variants;
CREATE POLICY product_service_price_variants_read
ON public.product_service_price_variants FOR SELECT TO authenticated
USING (
  mm_private.is_org_member(mm_private.business_org(business_id))
  AND (
    mm_private.has_business_permission(business_id, 'inventory.view'::text, (SELECT auth.uid()))
    OR mm_private.has_business_permission(business_id, 'inventory.manage'::text, (SELECT auth.uid()))
    OR mm_private.has_business_permission(business_id, 'sales.view'::text, (SELECT auth.uid()))
    OR mm_private.has_business_permission(business_id, 'sales.create'::text, (SELECT auth.uid()))
    OR mm_private.has_business_permission(business_id, 'pos.cash_bill.create'::text, (SELECT auth.uid()))
  )
);

DROP POLICY IF EXISTS product_service_price_variants_manage_insert ON public.product_service_price_variants;
CREATE POLICY product_service_price_variants_manage_insert
ON public.product_service_price_variants FOR INSERT TO authenticated
WITH CHECK (mm_private.has_business_permission(business_id, 'inventory.manage'::text, (SELECT auth.uid())));

DROP POLICY IF EXISTS product_service_price_variants_manage_update ON public.product_service_price_variants;
CREATE POLICY product_service_price_variants_manage_update
ON public.product_service_price_variants FOR UPDATE TO authenticated
USING (mm_private.has_business_permission(business_id, 'inventory.manage'::text, (SELECT auth.uid())))
WITH CHECK (mm_private.has_business_permission(business_id, 'inventory.manage'::text, (SELECT auth.uid())));

COMMIT;
