import { getCatalogData } from '@/lib/catalog';
import StorefrontClient from '@/components/storefront/StorefrontClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { divisions, products, gallery, dbConnected } = await getCatalogData();

  return (
    <StorefrontClient
      divisions={divisions}
      products={products}
      gallery={gallery}
      dbConnected={dbConnected}
    />
  );
}
