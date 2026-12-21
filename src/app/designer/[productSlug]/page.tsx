import { notFound, redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { getProductWithTemplate } from '@/lib/catalog';
import { queryOne } from '@/lib/db';
import { CanvasData } from '@/types';
import DesignerClient from '@/components/designer/DesignerClient';

export const dynamic = 'force-dynamic';

export default async function DesignerPage({
  params,
  searchParams,
}: {
  params: Promise<{ productSlug: string }>;
  searchParams: Promise<{
    w?: string;
    h?: string;
    m?: string;
    q?: string;
    designId?: string;
  }>;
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

  let initialCanvas: CanvasData | null = null;
  let savedDesignId: string | null = null;
  let savedDesignTitle: string | null = null;

  if (sp.designId) {
    const saved = await queryOne<{
      id: string;
      title: string;
      canvas_data: CanvasData;
    }>(
      'SELECT id, title, canvas_data FROM saved_designs WHERE id = $1 AND user_id = $2',
      [sp.designId, user.id]
    );
    if (saved) {
      savedDesignId = saved.id;
      savedDesignTitle = saved.title;
      initialCanvas = saved.canvas_data;
    }
  }

  return (
    <DesignerClient
      product={product}
      initialTemplate={template}
      initialSavedDesign={
        savedDesignId && initialCanvas
          ? { id: savedDesignId, title: savedDesignTitle || '', canvasData: initialCanvas }
          : null
      }
      initialParams={{
        w: sp.w ? Number(sp.w) : undefined,
        h: sp.h ? Number(sp.h) : undefined,
        m: sp.m,
        q: sp.q ? Number(sp.q) : undefined,
      }}
    />
  );
}

