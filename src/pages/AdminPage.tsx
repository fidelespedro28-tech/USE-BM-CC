import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, Plus, Save, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatCep, formatCurrency, slugify } from '../lib/format';
import { supabase } from '../lib/supabase';
import type {
  Category,
  OrderInquiry,
  OrderInquiryStatus,
  Product,
  ProductVariant,
  StoreSettings,
} from '../types/catalog';

type AdminTab = 'products' | 'categories' | 'settings' | 'inquiries';

export function AdminPage() {
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState<AdminTab>('products');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [inquiries, setInquiries] = useState<OrderInquiry[]>([]);
  const [settings, setSettings] = useState<StoreSettings>({
    id: 1,
    store_name: 'USE BM',
    whatsapp_url: 'https://wa.me/message/LNL7WWL6C3G3I1',
    whatsapp_number: '',
    origin_cep: '',
    shipping_provider: 'melhor_envio',
  });

  // Form produto
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodPromoPrice, setProdPromoPrice] = useState('');
  const [prodImageUrl, setProdImageUrl] = useState('');
  const [prodWeight, setProdWeight] = useState('');
  const [prodWidth, setProdWidth] = useState('');
  const [prodHeight, setProdHeight] = useState('');
  const [prodLength, setProdLength] = useState('');
  const [prodActive, setProdActive] = useState(true);

  // Form variação
  const [varProductId, setVarProductId] = useState<string>('');
  const [varSize, setVarSize] = useState('');
  const [varColor, setVarColor] = useState('');
  const [varSku, setVarSku] = useState('');
  const [varStock, setVarStock] = useState('0');

  // Form categoria
  const [catName, setCatName] = useState('');

  const notify = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
  };

  const mapDbError = (code: string | undefined, fallback: string) => {
    if (code === '23505') return 'Já existe um registro cadastrado com esse identificador.';
    if (code === '23514') return 'Dados inválidos: confira preço promocional, CEP (8 dígitos) ou dimensões.';
    if (code === '42501') return 'Sem permissão administrativa para executar esta operação.';
    return fallback;
  };

  const removeStorageImageByUrl = async (url: string) => {
    if (!supabase || !url) return;
    const marker = '/storage/v1/object/public/product-images/';
    const idx = url.indexOf(marker);
    if (idx === -1) return;
    const objectPath = decodeURIComponent(url.slice(idx + marker.length));
    if (objectPath) {
      await supabase.storage.from('product-images').remove([objectPath]);
    }
  };

  const loadAdminData = useCallback(async () => {
    if (!supabase) return;
    try {
      const [catRes, prodRes, varRes, setRes, inqRes] = await Promise.all([
        supabase.from('categories').select('*').order('sort_order', { ascending: true }),
        supabase.from('products').select('*').order('created_at', { ascending: false }),
        supabase.from('product_variants').select('*').order('created_at', { ascending: true }),
        supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('order_inquiries').select('*').order('created_at', { ascending: false }).limit(50),
      ]);

      if (catRes.error) throw catRes.error;
      if (prodRes.error) throw prodRes.error;
      if (varRes.error) throw varRes.error;

      const varMap = new Map<string, ProductVariant[]>();
      for (const v of varRes.data ?? []) {
        const list = varMap.get(v.product_id) ?? [];
        list.push(v);
        varMap.set(v.product_id, list);
      }

      setCategories(catRes.data ?? []);
      setProducts(
        (prodRes.data ?? []).map((p) => ({
          ...p,
          price: Number(p.price),
          promo_price: p.promo_price !== null ? Number(p.promo_price) : null,
          variants: varMap.get(p.id) ?? [],
        }))
      );
      if (setRes.data) setSettings(setRes.data);
      if (!inqRes.error && inqRes.data) setInquiries(inqRes.data as OrderInquiry[]);
    } catch {
      notify('err', 'Erro ao carregar os dados do painel.');
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdName('');
    setProdCategoryId('');
    setProdDesc('');
    setProdPrice('');
    setProdPromoPrice('');
    setProdImageUrl('');
    setProdWeight('');
    setProdWidth('');
    setProdHeight('');
    setProdLength('');
    setProdActive(true);
  };

  const handleEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProdName(p.name);
    setProdCategoryId(p.category_id ?? '');
    setProdDesc(p.description ?? '');
    setProdPrice(String(p.price));
    setProdPromoPrice(p.promo_price !== null ? String(p.promo_price) : '');
    setProdImageUrl(p.image_url ?? '');
    setProdWeight(p.weight_grams !== null ? String(p.weight_grams) : '');
    setProdWidth(p.width_cm !== null ? String(p.width_cm) : '');
    setProdHeight(p.height_cm !== null ? String(p.height_cm) : '');
    setProdLength(p.length_cm !== null ? String(p.length_cm) : '');
    setProdActive(p.active);
  };

  const handleImageUpload = async (file: File) => {
    if (!supabase) return;
    const isWebp = file.type === 'image/webp' || file.name.toLowerCase().endsWith('.webp');
    if (!isWebp) {
      notify('err', 'Envie a imagem do produto em formato WebP (.webp).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('err', 'A imagem WebP deve ter no máximo 5 MB.');
      return;
    }
    const previousUrl = prodImageUrl;
    const filePath = `products/${Date.now()}-${slugify(file.name.replace(/\.webp$/i, ''))}.webp`;
    const { error } = await supabase.storage.from('product-images').upload(filePath, file, {
      contentType: 'image/webp',
      upsert: false,
    });
    if (error) {
      notify('err', 'Não foi possível enviar a imagem para o Storage.');
      return;
    }
    if (previousUrl) {
      void removeStorageImageByUrl(previousUrl);
    }
    const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
    setProdImageUrl(data.publicUrl);
    notify('ok', 'Imagem WebP enviada com sucesso.');
  };

  const handleRemoveCurrentImage = async () => {
    if (!prodImageUrl) return;
    await removeStorageImageByUrl(prodImageUrl);
    setProdImageUrl('');
    notify('ok', 'Imagem removida.');
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const priceNum = Number(prodPrice);
    const promoNum = prodPromoPrice.trim() ? Number(prodPromoPrice) : null;
    if (!prodName.trim() || Number.isNaN(priceNum) || priceNum < 0) {
      notify('err', 'Informe nome e preço válido.');
      return;
    }
    if (promoNum !== null && (Number.isNaN(promoNum) || promoNum < 0 || promoNum > priceNum)) {
      notify('err', 'O preço promocional deve ser menor ou igual ao preço normal.');
      return;
    }

    const payload = {
      name: prodName.trim(),
      slug: `${slugify(prodName)}-${editingProductId ? editingProductId.slice(0, 6) : Date.now().toString(36)}`,
      category_id: prodCategoryId || null,
      description: prodDesc.trim(),
      price: priceNum,
      promo_price: promoNum,
      image_url: prodImageUrl.trim(),
      weight_grams: prodWeight.trim() ? Number(prodWeight) : null,
      width_cm: prodWidth.trim() ? Number(prodWidth) : null,
      height_cm: prodHeight.trim() ? Number(prodHeight) : null,
      length_cm: prodLength.trim() ? Number(prodLength) : null,
      active: prodActive,
    };

    const res = editingProductId
      ? await supabase.from('products').update(payload).eq('id', editingProductId)
      : await supabase.from('products').insert(payload);

    if (res.error) {
      notify('err', mapDbError(res.error.code, 'Erro ao salvar produto.'));
      return;
    }

    notify('ok', editingProductId ? 'Produto atualizado.' : 'Produto cadastrado.');
    resetProductForm();
    void loadAdminData();
  };

  const handleDeleteProduct = async (p: Product) => {
    if (!supabase) return;
    if (!window.confirm(`Excluir permanentemente "${p.name}" e suas variações?`)) return;
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    if (error) {
      notify('err', mapDbError(error.code, 'Erro ao excluir produto.'));
      return;
    }
    if (p.image_url) {
      void removeStorageImageByUrl(p.image_url);
    }
    if (editingProductId === p.id) resetProductForm();
    notify('ok', 'Produto excluído.');
    void loadAdminData();
  };

  const handleToggleProductActive = async (p: Product) => {
    if (!supabase) return;
    const { error } = await supabase.from('products').update({ active: !p.active }).eq('id', p.id);
    if (error) {
      notify('err', 'Erro ao alterar status do produto.');
      return;
    }
    notify('ok', p.active ? 'Produto desativado.' : 'Produto ativado.');
    void loadAdminData();
  };

  const handleAddVariant = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !varProductId) return;
    const stockNum = Math.max(0, Math.floor(Number(varStock) || 0));
    const { error } = await supabase.from('product_variants').insert({
      product_id: varProductId,
      size: varSize.trim(),
      color: varColor.trim(),
      sku: varSku.trim(),
      stock: stockNum,
      active: true,
    });
    if (error) {
      notify('err', 'Erro ao cadastrar variação.');
      return;
    }
    setVarSize('');
    setVarColor('');
    setVarSku('');
    setVarStock('0');
    notify('ok', 'Variação adicionada.');
    void loadAdminData();
  };

  const handleUpdateVariantStock = async (variant: ProductVariant, nextStock: number) => {
    if (!supabase) return;
    const { error } = await supabase
      .from('product_variants')
      .update({ stock: Math.max(0, nextStock) })
      .eq('id', variant.id);
    if (error) {
      notify('err', 'Erro ao atualizar estoque.');
      return;
    }
    notify('ok', 'Estoque atualizado.');
    void loadAdminData();
  };

  const handleDeleteVariant = async (id: string) => {
    if (!supabase) return;
    const { error } = await supabase.from('product_variants').delete().eq('id', id);
    if (error) {
      notify('err', 'Erro ao remover variação.');
      return;
    }
    notify('ok', 'Variação removida.');
    void loadAdminData();
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !catName.trim()) return;
    const { error } = await supabase.from('categories').insert({
      name: catName.trim(),
      slug: slugify(catName),
      sort_order: categories.length,
      active: true,
    });
    if (error) {
      notify('err', mapDbError(error.code, 'Erro ao criar categoria.'));
      return;
    }
    setCatName('');
    notify('ok', 'Categoria criada.');
    void loadAdminData();
  };

  const handleDeleteCategory = async (c: Category) => {
    if (!supabase) return;
    if (!window.confirm(`Remover a categoria "${c.name}"?`)) return;
    const { error } = await supabase.from('categories').delete().eq('id', c.id);
    if (error) {
      notify('err', mapDbError(error.code, 'Erro ao remover categoria.'));
      return;
    }
    notify('ok', 'Categoria removida.');
    void loadAdminData();
  };

  const handleToggleCategory = async (c: Category) => {
    if (!supabase) return;
    const { error } = await supabase.from('categories').update({ active: !c.active }).eq('id', c.id);
    if (error) {
      notify('err', mapDbError(error.code, 'Erro ao atualizar categoria.'));
      return;
    }
    void loadAdminData();
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const cleanCep = settings.origin_cep.replace(/\D/g, '');
    const cleanWa = settings.whatsapp_number.replace(/\D/g, '');
    if (cleanCep && cleanCep.length !== 8) {
      notify('err', 'O CEP de origem deve ter exatamente 8 dígitos.');
      return;
    }
    if (cleanWa && (cleanWa.length < 10 || cleanWa.length > 15)) {
      notify('err', 'O número de WhatsApp deve incluir DDI + DDD (10 a 15 dígitos).');
      return;
    }
    const { error } = await supabase
      .from('store_settings')
      .update({
        store_name: settings.store_name.trim() || 'USE BM',
        whatsapp_url: settings.whatsapp_url.trim() || 'https://wa.me/message/LNL7WWL6C3G3I1',
        whatsapp_number: cleanWa,
        origin_cep: cleanCep,
        shipping_provider: settings.shipping_provider,
      })
      .eq('id', 1);

    if (error) {
      notify('err', mapDbError(error.code, 'Erro ao salvar configurações.'));
      return;
    }
    notify('ok', 'Configurações salvas.');
  };

  const handleInquiryStatus = async (id: string, status: OrderInquiryStatus) => {
    if (!supabase) return;
    const { error } = await supabase.from('order_inquiries').update({ status }).eq('id', id);
    if (error) {
      notify('err', 'Erro ao atualizar status do pedido.');
      return;
    }
    notify('ok', 'Status atualizado.');
    void loadAdminData();
  };

  return (
    <div className="admin-shell">
      <div className="container" style={{ display: 'grid', gap: 20 }}>
        <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.5rem' }}>USE BM · Painel Administrativo</h1>
            <p style={{ margin: '4px 0 0', color: 'var(--paper-muted)', fontSize: '0.86rem' }}>
              Conectado como {user?.email}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/" className="btn-ghost">
              Ver catálogo
            </Link>
            <button type="button" className="btn-ghost" onClick={() => void signOut()}>
              <LogOut size={16} />
              <span>Sair</span>
            </button>
          </div>
        </header>

        <div className="category-tabs" style={{ justifyContent: 'flex-start' }}>
          <button
            type="button"
            className={`category-tab ${tab === 'products' ? 'category-tab--active' : ''}`}
            onClick={() => setTab('products')}
          >
            Produtos e Variações ({products.length})
          </button>
          <button
            type="button"
            className={`category-tab ${tab === 'categories' ? 'category-tab--active' : ''}`}
            onClick={() => setTab('categories')}
          >
            Categorias ({categories.length})
          </button>
          <button
            type="button"
            className={`category-tab ${tab === 'settings' ? 'category-tab--active' : ''}`}
            onClick={() => setTab('settings')}
          >
            WhatsApp e Frete
          </button>
          <button
            type="button"
            className={`category-tab ${tab === 'inquiries' ? 'category-tab--active' : ''}`}
            onClick={() => setTab('inquiries')}
          >
            Pedidos Recebidos ({inquiries.length})
          </button>
        </div>

        {feedback && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 12,
              border: `1px solid ${feedback.type === 'ok' ? 'var(--brand-500)' : '#ef4444'}`,
              fontSize: '0.9rem',
            }}
          >
            {feedback.text}
          </div>
        )}

        {tab === 'products' && (
          <div style={{ display: 'grid', gap: 20 }}>
            <form onSubmit={handleSaveProduct} className="admin-panel" style={{ display: 'grid', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                  {editingProductId ? 'Editar produto' : 'Novo produto'}
                </h2>
                {editingProductId && (
                  <button type="button" className="btn-ghost" onClick={resetProductForm}>
                    Cancelar edição
                  </button>
                )}
              </div>

              <div className="admin-form-grid">
                <div className="field-group">
                  <label htmlFor="prod-name">Nome da peça *</label>
                  <input
                    id="prod-name"
                    className="field-input"
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="prod-cat">Categoria</label>
                  <select
                    id="prod-cat"
                    className="field-input"
                    value={prodCategoryId}
                    onChange={(e) => setProdCategoryId(e.target.value)}
                  >
                    <option value="">Sem categoria</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="prod-price">Preço (R$) *</label>
                  <input
                    id="prod-price"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    className="field-input"
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="prod-promo">Preço promocional (R$)</label>
                  <input
                    id="prod-promo"
                    type="number"
                    step="0.01"
                    min="0"
                    className="field-input"
                    value={prodPromoPrice}
                    onChange={(e) => setProdPromoPrice(e.target.value)}
                  />
                </div>
              </div>

              <div className="admin-form-grid">
                <div className="field-group">
                  <label htmlFor="prod-weight">Peso (gramas, p/ frete)</label>
                  <input
                    id="prod-weight"
                    type="number"
                    min="1"
                    className="field-input"
                    value={prodWeight}
                    onChange={(e) => setProdWeight(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="prod-w">Largura (cm)</label>
                  <input
                    id="prod-w"
                    type="number"
                    step="0.1"
                    min="1"
                    className="field-input"
                    value={prodWidth}
                    onChange={(e) => setProdWidth(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="prod-h">Altura (cm)</label>
                  <input
                    id="prod-h"
                    type="number"
                    step="0.1"
                    min="1"
                    className="field-input"
                    value={prodHeight}
                    onChange={(e) => setProdHeight(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="prod-l">Comprimento (cm)</label>
                  <input
                    id="prod-l"
                    type="number"
                    step="0.1"
                    min="1"
                    className="field-input"
                    value={prodLength}
                    onChange={(e) => setProdLength(e.target.value)}
                  />
                </div>
              </div>

              <div className="admin-form-grid">
                <div className="field-group">
                  <label htmlFor="prod-img">URL da imagem (WebP)</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      id="prod-img"
                      className="field-input"
                      value={prodImageUrl}
                      onChange={(e) => setProdImageUrl(e.target.value)}
                    />
                    {prodImageUrl && (
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => void handleRemoveCurrentImage()}
                        title="Remover imagem"
                        aria-label="Remover imagem"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
                <div className="field-group">
                  <label htmlFor="prod-upload">Ou enviar arquivo .webp</label>
                  <input
                    id="prod-upload"
                    type="file"
                    accept="image/webp"
                    className="field-input"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleImageUpload(file);
                    }}
                  />
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="prod-desc">Descrição</label>
                <textarea
                  id="prod-desc"
                  rows={2}
                  className="field-input"
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                />
              </div>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.9rem' }}>
                <input
                  type="checkbox"
                  checked={prodActive}
                  onChange={(e) => setProdActive(e.target.checked)}
                />
                Produto ativo no catálogo público
              </label>

              <div>
                <button type="submit" className="btn-brand">
                  <Save size={16} />
                  <span>{editingProductId ? 'Salvar alterações' : 'Cadastrar produto'}</span>
                </button>
              </div>
            </form>

            {/* Lista de produtos + variações */}
            <div style={{ display: 'grid', gap: 14 }}>
              {products.map((p) => (
                <div key={p.id} className="admin-panel" style={{ display: 'grid', gap: 14 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
                    <div>
                      <strong>{p.name}</strong>{' '}
                      <span style={{ color: 'var(--brand-300)', marginLeft: 8 }}>
                        {formatCurrency(p.promo_price ?? p.price)}
                      </span>
                      <span style={{ color: 'var(--paper-subtle)', fontSize: '0.82rem', marginLeft: 10 }}>
                        {p.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="btn-ghost" onClick={() => handleEditProduct(p)}>
                        Editar
                      </button>
                      <button type="button" className="btn-ghost" onClick={() => handleToggleProductActive(p)}>
                        {p.active ? 'Desativar' : 'Ativar'}
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => setVarProductId(varProductId === p.id ? '' : p.id)}
                      >
                        <Plus size={15} />
                        <span>Variação</span>
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => void handleDeleteProduct(p)}
                        aria-label={`Excluir ${p.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {varProductId === p.id && (
                    <form
                      onSubmit={handleAddVariant}
                      style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 8, borderTop: '1px solid var(--edge)' }}
                    >
                      <input
                        placeholder="Tamanho (ex: M)"
                        className="field-input"
                        style={{ flex: '1 1 110px' }}
                        value={varSize}
                        onChange={(e) => setVarSize(e.target.value)}
                      />
                      <input
                        placeholder="Cor (ex: Preto)"
                        className="field-input"
                        style={{ flex: '1 1 120px' }}
                        value={varColor}
                        onChange={(e) => setVarColor(e.target.value)}
                      />
                      <input
                        placeholder="SKU"
                        className="field-input"
                        style={{ flex: '1 1 110px' }}
                        value={varSku}
                        onChange={(e) => setVarSku(e.target.value)}
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="Estoque"
                        className="field-input"
                        style={{ flex: '0 1 100px' }}
                        value={varStock}
                        onChange={(e) => setVarStock(e.target.value)}
                      />
                      <button type="submit" className="btn-brand">
                        Adicionar
                      </button>
                    </form>
                  )}

                  {(p.variants ?? []).length > 0 && (
                    <div style={{ display: 'grid', gap: 8 }}>
                      {(p.variants ?? []).map((v) => (
                        <div
                          key={v.id}
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 10,
                            padding: '8px 12px',
                            borderRadius: 10,
                            border: '1px solid var(--edge)',
                            fontSize: '0.86rem',
                          }}
                        >
                          <span>
                            {[v.size, v.color].filter(Boolean).join(' · ') || 'Padrão'}{' '}
                            {v.sku ? `· SKU ${v.sku}` : ''}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span>Estoque:</span>
                            <input
                              type="number"
                              min="0"
                              className="field-input"
                              style={{ width: 84, minHeight: 34 }}
                              defaultValue={v.stock}
                              onBlur={(e) => {
                                const next = Number(e.target.value);
                                if (!Number.isNaN(next) && next !== v.stock) {
                                  void handleUpdateVariantStock(v, next);
                                }
                              }}
                            />
                            <button
                              type="button"
                              className="btn-ghost"
                              style={{ minHeight: 34, padding: '0 10px' }}
                              onClick={() => handleDeleteVariant(v.id)}
                              aria-label="Remover variação"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'categories' && (
          <div className="admin-panel" style={{ display: 'grid', gap: 16 }}>
            <form onSubmit={handleAddCategory} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                placeholder="Nome da categoria (ex: Camisetas, Calças)"
                className="field-input"
                style={{ flex: '1 1 240px' }}
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
              <button type="submit" className="btn-brand">
                Criar categoria
              </button>
            </form>

            <div style={{ display: 'grid', gap: 8 }}>
              {categories.map((c) => (
                <div
                  key={c.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 14px',
                    borderRadius: 12,
                    border: '1px solid var(--edge)',
                  }}
                >
                  <span>
                    {c.name} <small style={{ color: 'var(--paper-subtle)' }}>({c.active ? 'Ativa' : 'Inativa'})</small>
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn-ghost" onClick={() => handleToggleCategory(c)}>
                      {c.active ? 'Desativar' : 'Ativar'}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => void handleDeleteCategory(c)}
                      aria-label={`Remover categoria ${c.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="admin-panel" style={{ display: 'grid', gap: 16 }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Configurações da Loja</h2>
            <div className="admin-form-grid">
              <div className="field-group">
                <label htmlFor="set-name">Nome da loja</label>
                <input
                  id="set-name"
                  className="field-input"
                  value={settings.store_name}
                  onChange={(e) => setSettings({ ...settings, store_name: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label htmlFor="set-wa-url">Link oficial do WhatsApp</label>
                <input
                  id="set-wa-url"
                  className="field-input"
                  value={settings.whatsapp_url}
                  onChange={(e) => setSettings({ ...settings, whatsapp_url: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label htmlFor="set-wa-num">Número direto DDI+DDD (opcional, p/ texto pré-preenchido)</label>
                <input
                  id="set-wa-num"
                  placeholder="5563999999999"
                  className="field-input"
                  value={settings.whatsapp_number}
                  onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label htmlFor="set-cep">CEP de origem (Tocantinópolis - TO)</label>
                <input
                  id="set-cep"
                  placeholder="77900-000"
                  className="field-input"
                  value={formatCep(settings.origin_cep)}
                  onChange={(e) => setSettings({ ...settings, origin_cep: e.target.value })}
                />
              </div>
            </div>

            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--paper-muted)' }}>
              Segurança: o token da transportadora (<code>MELHOR_ENVIO_TOKEN</code>) deve ser configurado apenas nas
              Edge Function Secrets do Supabase, nunca no frontend.
            </p>

            <div>
              <button type="submit" className="btn-brand">
                <Save size={16} />
                <span>Salvar configurações</span>
              </button>
            </div>
          </form>
        )}

        {tab === 'inquiries' && (
          <div className="admin-panel" style={{ display: 'grid', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Solicitações recebidas via catálogo</h2>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--paper-muted)' }}>
              Solicitações enviadas para o WhatsApp iniciam como “Recebido” e só viram “Venda confirmada” quando você
              marcar manualmente.
            </p>

            {inquiries.length === 0 ? (
              <p style={{ color: 'var(--paper-subtle)' }}>Nenhuma solicitação registrada ainda.</p>
            ) : (
              inquiries.map((inq) => (
                <div
                  key={inq.id}
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    border: '1px solid var(--edge)',
                    display: 'grid',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }}>
                    <strong>
                      {new Date(inq.created_at).toLocaleString('pt-BR')} · Subtotal {formatCurrency(Number(inq.subtotal))}
                    </strong>
                    <select
                      className="field-input"
                      style={{ width: 200, minHeight: 36 }}
                      value={inq.status}
                      onChange={(e) => void handleInquiryStatus(inq.id, e.target.value as OrderInquiryStatus)}
                    >
                      <option value="recebido">Recebido (WhatsApp)</option>
                      <option value="em_atendimento">Em atendimento</option>
                      <option value="venda_confirmada">Venda confirmada</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                  </div>
                  {inq.destination_cep && (
                    <span style={{ fontSize: '0.84rem', color: 'var(--paper-muted)' }}>
                      CEP: {formatCep(inq.destination_cep)}
                    </span>
                  )}
                  <div style={{ fontSize: '0.84rem', color: 'var(--paper-muted)' }}>
                    {Array.isArray(inq.items) &&
                      inq.items.map((item, idx) => (
                        <div key={idx}>
                          • {item.quantity}x {item.name} ({[item.size, item.color].filter(Boolean).join(' · ')})
                        </div>
                      ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
