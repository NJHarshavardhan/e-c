CREATE OR REPLACE FUNCTION public.place_order(
  p_organization_id UUID, p_customer_id UUID, p_idempotency_key TEXT, p_items JSONB,
  p_coupon_code TEXT DEFAULT NULL, p_shipping_address JSONB DEFAULT NULL,
  p_billing_address JSONB DEFAULT NULL, p_notes TEXT DEFAULT NULL, p_currency TEXT DEFAULT 'INR'
) RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE
  v_order_id UUID; v_existing UUID; v_item JSONB; v_variant RECORD;
  v_subtotal INT := 0; v_discount INT := 0; v_total INT; v_coupon RECORD;
  v_order_number TEXT; v_qty INT;
BEGIN
  SELECT id INTO v_existing FROM public.orders WHERE idempotency_key = p_idempotency_key;
  IF v_existing IS NOT NULL THEN RETURN v_existing; END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := (v_item->>'quantity')::INT;
    SELECT * INTO v_variant FROM public.product_variants
    WHERE id = (v_item->>'variant_id')::UUID AND organization_id = p_organization_id
      AND is_active = true AND deleted_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'VARIANT_NOT_FOUND' USING ERRCODE = 'P0001'; END IF;
    IF v_variant.stock_quantity < v_qty THEN RAISE EXCEPTION 'INSUFFICIENT_STOCK' USING ERRCODE = 'P0001'; END IF;
    v_subtotal := v_subtotal + (v_variant.price_minor * v_qty);
  END LOOP;

  IF p_coupon_code IS NOT NULL THEN
    SELECT * INTO v_coupon FROM public.coupons
    WHERE organization_id = p_organization_id AND upper(code) = upper(p_coupon_code)
      AND is_active = true AND (starts_at IS NULL OR starts_at <= NOW())
      AND (ends_at IS NULL OR ends_at >= NOW())
      AND (usage_limit IS NULL OR used_count < usage_limit) FOR UPDATE;
    IF FOUND THEN
      IF v_coupon.min_order_minor IS NOT NULL AND v_subtotal < v_coupon.min_order_minor THEN
        RAISE EXCEPTION 'COUPON_MIN_ORDER' USING ERRCODE = 'P0001';
      END IF;
      IF v_coupon.discount_type = 'percent' THEN v_discount := (v_subtotal * v_coupon.discount_value) / 10000;
      ELSE v_discount := v_coupon.discount_value; END IF;
      IF v_coupon.max_discount_minor IS NOT NULL AND v_discount > v_coupon.max_discount_minor THEN
        v_discount := v_coupon.max_discount_minor;
      END IF;
      UPDATE public.coupons SET used_count = used_count + 1 WHERE id = v_coupon.id;
    END IF;
  END IF;

  v_total := GREATEST(v_subtotal - v_discount, 0);
  v_order_number := 'ORD-' || to_char(NOW(), 'YYYYMMDD') || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  INSERT INTO public.orders (
    organization_id, customer_id, order_number, status, currency,
    subtotal_minor, discount_minor, tax_minor, shipping_minor, total_minor,
    coupon_id, shipping_address, billing_address, notes, idempotency_key, placed_at
  ) VALUES (
    p_organization_id, p_customer_id, v_order_number, 'awaiting_payment', p_currency,
    v_subtotal, v_discount, 0, 0, v_total,
    v_coupon.id, p_shipping_address, p_billing_address, p_notes, p_idempotency_key, NOW()
  ) RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := (v_item->>'quantity')::INT;
    SELECT * INTO v_variant FROM public.product_variants WHERE id = (v_item->>'variant_id')::UUID FOR UPDATE;
    UPDATE public.product_variants SET stock_quantity = stock_quantity - v_qty WHERE id = v_variant.id;
    INSERT INTO public.inventory_movements (organization_id, product_variant_id, quantity_delta, reason, reference_type, reference_id)
    VALUES (p_organization_id, v_variant.id, -v_qty, 'sale', 'order', v_order_id);
    INSERT INTO public.order_items (order_id, organization_id, product_variant_id, product_name, variant_name, sku, attributes, quantity, unit_price_minor, total_minor)
    SELECT v_order_id, p_organization_id, v_variant.id, p.name, v_variant.name, v_variant.sku, v_variant.attributes, v_qty, v_variant.price_minor, v_variant.price_minor * v_qty
    FROM public.products p WHERE p.id = v_variant.product_id;
  END LOOP;

  INSERT INTO public.order_status_history (order_id, organization_id, from_status, to_status, note)
  VALUES (v_order_id, p_organization_id, NULL, 'awaiting_payment', 'Order placed');
  RETURN v_order_id;
END;
$$;
