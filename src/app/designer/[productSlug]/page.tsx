import { notFound, redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { getProductWithTemplate } from '@/lib/catalog';
import DesignerClient from '@/components/designer/DesignerClient';

export const dynamic = 'force-dynamic';

export default async function DesignerPage({
  params,
  searchParams,
}: {
  params: Promise<{ productSlug: string }>;
  searchParams: Promise<{ w?: string; h?: string; m?: string; q?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const { productSlug } = await params;
  const sp = await searchParams;
  const { product, template } = await getProductWithTemplate(productSlug);

  if (!product) {
    notFound();
  }

  return (
    <DesignerClient
      product={product}
      initialTemplate={template}
      initialParams={{
        w: sp.w ? Number(sp.w) : undefined,
        h: sp.h ? Number(sp.h) : undefined,
        m: sp.m,
        q: sp.q ? Number(sp.q) : undefined,
      }}
    />
  );
}

