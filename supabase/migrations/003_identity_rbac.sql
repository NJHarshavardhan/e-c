CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module TEXT NOT NULL, action TEXT NOT NULL, description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE (module, action)
);
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID, name TEXT NOT NULL, slug TEXT NOT NULL, description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, slug)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_roles_platform_slug ON public.roles (slug) WHERE organization_id IS NULL;
CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);
CREATE TABLE IF NOT EXISTS public.memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL, user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('invited','active','suspended','removed')),
  invited_by UUID REFERENCES public.users(id), invited_at TIMESTAMPTZ, accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_memberships_user ON public.memberships (user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_org ON public.memberships (organization_id);

INSERT INTO public.permissions (module, action, description) VALUES
  ('dashboard','view','View dashboard'),('organizations','view','List organizations'),
  ('organizations','create','Create organization'),('organizations','update','Update organization'),
  ('organizations','delete','Delete/suspend organization'),('organizations','export','Export organizations'),
  ('plans','view','View plans'),('plans','create','Create plan'),('plans','update','Update plan'),('plans','delete','Delete plan'),
  ('products','view','View products'),('products','create','Create product'),('products','update','Update product'),
  ('products','delete','Delete product'),('products','export','Export products'),
  ('categories','view','View categories'),('categories','create','Create category'),('categories','update','Update category'),('categories','delete','Delete category'),
  ('inventory','view','View inventory'),('inventory','create','Adjust inventory'),('inventory','update','Update inventory'),('inventory','export','Export inventory'),
  ('orders','view','View orders'),('orders','create','Create order'),('orders','update','Update order status'),
  ('orders','delete','Cancel order'),('orders','export','Export orders'),
  ('customers','view','View customers'),('customers','create','Create customer'),('customers','update','Update customer'),
  ('customers','delete','Delete customer'),('customers','export','Export customers'),
  ('coupons','view','View coupons'),('coupons','create','Create coupon'),('coupons','update','Update coupon'),('coupons','delete','Delete coupon'),
  ('content','view','View pages/content'),('content','create','Create content'),('content','update','Update content'),('content','delete','Delete content'),
  ('theme','view','View theme'),('theme','update','Update theme'),
  ('users','view','View users'),('users','create','Invite/create user'),('users','update','Update user'),('users','delete','Remove user'),
  ('roles','view','View roles'),('roles','create','Create role'),('roles','update','Update role'),('roles','delete','Delete role'),
  ('email','view','View email templates/outbox'),('email','update','Edit email templates'),
  ('reports','view','View reports'),('reports','export','Export reports'),
  ('logs','view','View audit/app logs'),('logs','export','Export logs'),
  ('settings','view','View settings'),('settings','update','Update settings')
ON CONFLICT (module, action) DO NOTHING;

INSERT INTO public.roles (id, organization_id, name, slug, description, is_system) VALUES
  ('00000000-0000-0000-0000-000000000001', NULL, 'Super Admin', 'super_admin', 'Platform owner', true),
  ('00000000-0000-0000-0000-000000000002', NULL, 'Organization Owner', 'org_owner', 'Store owner', true),
  ('00000000-0000-0000-0000-000000000003', NULL, 'Organization Manager', 'org_manager', 'Store manager', true),
  ('00000000-0000-0000-0000-000000000004', NULL, 'Organization Staff', 'org_staff', 'Store staff', true),
  ('00000000-0000-0000-0000-000000000005', NULL, 'Customer', 'customer', 'Store customer', true)
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000001', id FROM public.permissions ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000002', id FROM public.permissions
WHERE module NOT IN ('organizations','plans') OR (module='organizations' AND action IN ('view','update'))
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000003', id FROM public.permissions
WHERE module IN ('dashboard','products','categories','inventory','orders','customers','coupons','content','theme','reports','settings')
  AND action IN ('view','create','update','export') ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000004', id FROM public.permissions
WHERE module IN ('dashboard','products','categories','inventory','orders','customers') AND action IN ('view','update')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000005', id FROM public.permissions
WHERE module='orders' AND action='view' ON CONFLICT DO NOTHING;

DROP TRIGGER IF EXISTS roles_set_updated_at ON public.roles;
CREATE TRIGGER roles_set_updated_at BEFORE UPDATE ON public.roles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS memberships_set_updated_at ON public.memberships;
CREATE TRIGGER memberships_set_updated_at BEFORE UPDATE ON public.memberships FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
