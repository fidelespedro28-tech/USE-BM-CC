import type { Category, Product, ShippingQuote } from '../types/catalog';

export const DEV_DEMO_CATEGORIES: Category[] = [
  { id: 'demo-cat-1', name: 'Camisetas (Demo)', slug: 'camisetas-demo', sort_order: 1, active: true },
  { id: 'demo-cat-2', name: 'Camisas (Demo)', slug: 'camisas-demo', sort_order: 2, active: true },
  { id: 'demo-cat-3', name: 'Calças (Demo)', slug: 'calcas-demo', sort_order: 3, active: true },
];

export const DEV_DEMO_PRODUCTS: Product[] = [
  {
    id: 'demo-prod-1',
    category_id: 'demo-cat-1',
    name: '[DEMONSTRAÇÃO] Camiseta Heavy Cotton Preta',
    slug: 'demo-camiseta-heavy-preta',
    description: 'Item fictício apenas para visualização de layout em ambiente de desenvolvimento.',
    price: 119.9,
    promo_price: 99.9,
    image_url: '/logo-use-bm.jpg',
    weight_grams: 280,
    width_cm: 22,
    height_cm: 4,
    length_cm: 28,
    active: true,
    variants: [
      { id: 'demo-v-1', product_id: 'demo-prod-1', sku: 'DEMO-01-P', size: 'P', color: 'Preto', stock: 3, active: true },
      { id: 'demo-v-2', product_id: 'demo-prod-1', sku: 'DEMO-01-M', size: 'M', color: 'Preto', stock: 5, active: true },
      { id: 'demo-v-3', product_id: 'demo-prod-1', sku: 'DEMO-01-G', size: 'G', color: 'Preto', stock: 2, active: true },
      { id: 'demo-v-4', product_id: 'demo-prod-1', sku: 'DEMO-01-GG', size: 'GG', color: 'Preto', stock: 0, active: true },
    ],
  },
  {
    id: 'demo-prod-2',
    category_id: 'demo-cat-2',
    name: '[DEMONSTRAÇÃO] Camisa Linho Off-White',
    slug: 'demo-camisa-linho-off',
    description: 'Item fictício apenas para visualização de layout em ambiente de desenvolvimento.',
    price: 189.9,
    promo_price: null,
    image_url: '/logo-use-bm.jpg',
    weight_grams: 340,
    width_cm: 24,
    height_cm: 5,
    length_cm: 30,
    active: true,
    variants: [
      { id: 'demo-v-5', product_id: 'demo-prod-2', sku: 'DEMO-02-M', size: 'M', color: 'Off-White', stock: 4, active: true },
      { id: 'demo-v-6', product_id: 'demo-prod-2', sku: 'DEMO-02-G', size: 'G', color: 'Off-White', stock: 3, active: true },
    ],
  },
  {
    id: 'demo-prod-3',
    category_id: 'demo-cat-3',
    name: '[DEMONSTRAÇÃO] Calça Alfaiataria Slim',
    slug: 'demo-calca-alfaiataria',
    description: 'Item fictício apenas para visualização de layout em ambiente de desenvolvimento.',
    price: 229.9,
    promo_price: null,
    image_url: '/logo-use-bm.jpg',
    weight_grams: 480,
    width_cm: 26,
    height_cm: 6,
    length_cm: 34,
    active: true,
    variants: [
      { id: 'demo-v-7', product_id: 'demo-prod-3', sku: 'DEMO-03-40', size: '40', color: 'Preto', stock: 2, active: true },
      { id: 'demo-v-8', product_id: 'demo-prod-3', sku: 'DEMO-03-42', size: '42', color: 'Preto', stock: 4, active: true },
      { id: 'demo-v-9', product_id: 'demo-prod-3', sku: 'DEMO-03-44', size: '44', color: 'Preto', stock: 1, active: true },
    ],
  },
];

export function getDevDemoShippingQuotes(): ShippingQuote[] {
  return [
    {
      id: 'demo-pac',
      name: 'PAC [SIMULAÇÃO DE TESTE]',
      company: 'Correios (Demo)',
      price: 24.9,
      deliveryDays: 7,
    },
    {
      id: 'demo-sedex',
      name: 'SEDEX [SIMULAÇÃO DE TESTE]',
      company: 'Correios (Demo)',
      price: 42.5,
      deliveryDays: 3,
    },
  ];
}
