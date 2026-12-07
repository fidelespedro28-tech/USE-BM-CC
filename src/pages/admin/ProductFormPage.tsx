import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { mapDbError, removeStorageImageByUrl } from '../../lib/adminHelpers';
import { slugify } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import type { Category, ProductVariant } from '../../types/catalog';

const NEUTRAL_DESCRIPTION =
  'Peça masculina da USE BM. Consulte as opções de tamanho e cor disponíveis e fale com a loja pelo WhatsApp para confirmar os detalhes e a disponibilidade.';

export function ProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState(id ? '' : NEUTRAL_DESCRIPTION);
  const [price, setPrice] = useState('');
  const [promoPrice, setPromoPrice] = useState('');
  const [costPrice, setCostPrice] = useState('0');
  const [imageUrl, setImageUrl] = useState('');
  const [weightGrams, setWeightGrams] = useState('');
  const [widthCm, setWidthCm] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [lengthCm, setLengthCm] = useState('');
  const [active, setActive] = useState(true);

  const [varSize, setVarSize] = useState('');
  const [varColor, setVarColor] = useState('');
  const [varSku, setVarSku] = useState('');
  const [varStock, setVarStock] = useState('0');
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [editSize, setEditSize] = useState('');
  const [editColor, setEditColor] = useState('');
  const [editSku, setEditSku] = useState('');
  const [variantBusyId, setVariantBusyId] = useState<string | null>(null);

  const loadForm = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const catRes = await supabase.from('categories').select('*').order('sort_order', { ascending: true });
      if (catRes.error) throw catRes.error;
      setCategories(catRes.data ?? []);

      if (id) {
        const [prodRes, costRes, varRes] = await Promise.all([
          supabase.from('products').select('*').eq('id', id).maybeSingle(),
          supabase.from('product_costs').select('cost_price').eq('product_id', id).maybeSingle(),
          supabase.from('product_variants').select('*').eq('product_id', id).order('created_at', { ascending: true }),
        ]);

        if (prodRes.error) throw prodRes.error;
        if (!prodRes.data) {
          setFeedback({ type: 'err', text: 'Produto não encontrado.' });
          setLoading(false);
          return;
        }

        const p = prodRes.data;
        setName(p.name);
        setCategoryId(p.category_id ?? '');
        setDescription(p.description ?? '');
        setPrice(String(p.price));
        setPromoPrice(p.promo_price !== null ? String(p.promo_price) : '');
        setCostPrice(costRes.data ? String(costRes.data.cost_price) : '0');
        setImageUrl(p.image_url ?? '');
        setWeightGrams(p.weight_grams !== null ? String(p.weight_grams) : '');
        setWidthCm(p.width_cm !== null ? String(p.width_cm) : '');
        setHeightCm(p.height_cm !== null ? String(p.height_cm) : '');
        setLengthCm(p.length_cm !== null ? String(p.length_cm) : '');
        setActive(p.active);
        setVariants(varRes.data ?? []);
      }
    } catch {
      setFeedback({ type: 'err', text: 'Erro ao carregar informações do produto.' });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadForm();
  }, [loadForm]);

  const handleImageUpload = async (file: File) => {
    if (!supabase) return;
    const isWebp = file.type === 'image/webp' || file.name.toLowerCase().endsWith('.webp');
    if (!isWebp) {
      setFeedback({ type: 'err', text: 'Envie a imagem do produto em formato WebP (.webp).' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: 'err', text: 'A imagem WebP deve ter no máximo 5 MB.' });
      return;
    }

    const previousUrl = imageUrl;
    const path = `products/${Date.now()}-${slugify(file.name.replace(/\.webp$/i, ''))}.webp`;
    const { error } = await supabase.storage.from('product-images').upload(path, file, {
      contentType: 'image/webp',
      upsert: false,
    });
    if (error) {
      setFeedback({ type: 'err', text: 'Erro ao enviar imagem para o Storage.' });
      return;
    }
    if (previousUrl) void removeStorageImageByUrl(previousUrl);
    const { data } = supabase.storage.from('product-images').getPublicUrl(path);
    setImageUrl(data.publicUrl);
    setFeedback({ type: 'ok', text: 'Imagem WebP enviada com sucesso.' });
  };

  const handleRemoveImage = async () => {
    if (!imageUrl) return;
    await removeStorageImageByUrl(imageUrl);
    setImageUrl('');
    setFeedback({ type: 'ok', text: 'Imagem removida.' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const priceNum = Number(price);
    const promoNum = promoPrice.trim() ? Number(promoPrice) : null;
    const costNum = costPrice.trim() ? Number(costPrice) : 0;

    if (!name.trim() || Number.isNaN(priceNum) || priceNum < 0) {
      setFeedback({ type: 'err', text: 'Informe nome e preço de venda válido.' });
      return;
    }
    if (promoNum !== null && (Number.isNaN(promoNum) || promoNum < 0 || promoNum > priceNum)) {
      setFeedback({ type: 'err', text: 'O preço promocional deve ser menor ou igual ao preço normal.' });
      return;
    }
    if (Number.isNaN(costNum) || costNum < 0) {
      setFeedback({ type: 'err', text: 'O preço de custo não pode ser negativo.' });
      return;
    }

    setSaving(true);
    setFeedback(null);

    const payload = {
      name: name.trim(),
      slug: `${slugify(name)}-${id ? id.slice(0, 6) : Date.now().toString(36)}`,
      category_id: categoryId || null,
      description: description.trim(),
      price: priceNum,
      promo_price: promoNum,
      image_url: imageUrl.trim(),
      weight_grams: weightGrams.trim() ? Number(weightGrams) : null,
      width_cm: widthCm.trim() ? Number(widthCm) : null,
      height_cm: heightCm.trim() ? Number(heightCm) : null,
      length_cm: lengthCm.trim() ? Number(lengthCm) : null,
      active,
    };

    try {
      let savedProductId = id ?? '';

      if (id) {
        const { error } = await supabase.from('products').update(payload).eq('id', id);
        if (error) {
          setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao atualizar produto.') });
          setSaving(false);
          return;
        }
      } else {
        const { data, error } = await supabase.from('products').insert(payload).select('id').single();
        if (error || !data) {
          setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao cadastrar produto.') });
          setSaving(false);
          return;
        }
        savedProductId = data.id;
      }

      const { error: costErr } = await supabase
        .from('product_costs')
        .upsert({ product_id: savedProductId, cost_price: costNum }, { onConflict: 'product_id' });
      if (costErr) {
        setFeedback({ type: 'err', text: mapDbError(costErr, 'Produto salvo, mas erro ao gravar custo privado.') });
        setSaving(false);
        return;
      }

      setFeedback({ type: 'ok', text: id ? 'Produto atualizado com sucesso.' : 'Produto cadastrado! Adicione as variações abaixo.' });
      if (!id) {
        navigate(`/admin/produtos/${savedProductId}`, { replace: true });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddVariant = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !id) return;
    const sizeTrim = varSize.trim();
    const colorTrim = varColor.trim();
    const skuTrim = varSku.trim();
    if (!sizeTrim && !colorTrim && !skuTrim) {
      setFeedback({ type: 'err', text: 'Informe ao menos tamanho, cor ou SKU para adicionar a variação.' });
      return;
    }

    const stockNum = Math.max(0, Math.floor(Number(varStock) || 0));
    const { data: inserted, error } = await supabase
      .from('product_variants')
      .insert({
        product_id: id,
        size: sizeTrim,
        color: colorTrim,
        sku: skuTrim,
        stock: 0,
        active: true,
      })
      .select('id')
      .single();

    if (error || !inserted) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao adicionar variação.') });
      return;
    }

    if (stockNum > 0) {
      const { error: movErr } = await supabase.rpc('adjust_variant_stock', {
        p_variant_id: inserted.id,
        p_movement_type: 'entrada',
        p_quantity: stockNum,
        p_reason: 'Estoque inicial da variação',
      });
      if (movErr) {
        setFeedback({
          type: 'err',
          text: mapDbError(movErr, 'Variação criada, mas houve erro ao registrar o estoque inicial.'),
        });
        void loadForm();
        return;
      }
    }

    setVarSize('');
    setVarColor('');
    setVarSku('');
    setVarStock('0');
    setFeedback({ type: 'ok', text: 'Variação adicionada com sucesso.' });
    void loadForm();
  };

  const startEditVariant = (v: ProductVariant) => {
    setEditingVariantId(v.id);
    setEditSize(v.size ?? '');
    setEditColor(v.color ?? '');
    setEditSku(v.sku ?? '');
  };

  const handleSaveVariantEdit = async (variantId: string) => {
    if (!supabase) return;
    if (!editSize.trim() && !editColor.trim() && !editSku.trim()) {
      setFeedback({ type: 'err', text: 'Informe tamanho, cor ou SKU válido.' });
      return;
    }
    setVariantBusyId(variantId);
    const { error } = await supabase
      .from('product_variants')
      .update({
        size: editSize.trim(),
        color: editColor.trim(),
        sku: editSku.trim(),
      })
      .eq('id', variantId);
    setVariantBusyId(null);

    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao salvar alteração da variação.') });
      return;
    }
    setEditingVariantId(null);
    setFeedback({ type: 'ok', text: 'Variação atualizada.' });
    void loadForm();
  };

  const handleToggleVariantActive = async (v: ProductVariant) => {
    if (!supabase) return;
    setVariantBusyId(v.id);
    const { error } = await supabase.from('product_variants').update({ active: !v.active }).eq('id', v.id);
    setVariantBusyId(null);
    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao atualizar variação.') });
      return;
    }
    setFeedback({ type: 'ok', text: v.active ? 'Variação desativada.' : 'Variação reativada.' });
    void loadForm();
  };

  const handleDeleteVariant = async (v: ProductVariant) => {
    if (!supabase) return;
    setVariantBusyId(v.id);
    try {
      const [movCheck, saleCheck] = await Promise.all([
        supabase.from('stock_movements').select('id', { count: 'exact', head: true }).eq('variant_id', v.id),
        supabase.from('sale_items').select('id', { count: 'exact', head: true }).eq('variant_id', v.id),
      ]);

      if (movCheck.error || saleCheck.error) {
        setFeedback({ type: 'err', text: 'Não foi possível verificar o histórico desta variação.' });
        return;
      }

      const hasHistory = (movCheck.count ?? 0) > 0 || (saleCheck.count ?? 0) > 0;
      if (hasHistory) {
        if (
          v.active &&
          window.confirm(
            'Esta variação possui movimentações de estoque ou vendas vinculadas e não pode ser apagada fisicamente.\n\nDeseja desativá-la para preservar o histórico?'
          )
        ) {
          const { error: deactErr } = await supabase.from('product_variants').update({ active: false }).eq('id', v.id);
          if (deactErr) {
            setFeedback({ type: 'err', text: mapDbError(deactErr, 'Erro ao desativar variação.') });
            return;
          }
          setFeedback({ type: 'ok', text: 'Variação desativada com histórico preservado.' });
          void loadForm();
        } else {
          setFeedback({
            type: 'err',
            text: 'Exclusão física bloqueada: a variação possui histórico vinculado. Use "Desativar".',
          });
        }
        return;
      }

      if (!window.confirm('Remover permanentemente esta variação sem histórico?')) return;

      const { error } = await supabase.from('product_variants').delete().eq('id', v.id);
      if (error) {
        setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao remover variação.') });
        return;
      }
      setVariants((prev) => prev.filter((row) => row.id !== v.id));
      setFeedback({ type: 'ok', text: 'Variação removida.' });
      void loadForm();
    } finally {
      setVariantBusyId(null);
    }
  };

  return (
    <AdminLayout
      title={isEditing ? 'Editar Produto' : 'Novo Produto'}
      subtitle="Defina preços, custo privado (invisível no catálogo público), dimensões de envio e variações."
      actions={
        <Link to="/admin/produtos" className="btn-ghost" style={{ minHeight: 40 }}>
          <ArrowLeft size={16} />
          <span>Voltar</span>
        </Link>
      }
    >
      {feedback && (
        <div className={`adm-alert ${feedback.type === 'ok' ? 'adm-alert--ok' : 'adm-alert--err'}`} role="status">
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="adm-panel">Carregando formulário...</div>
      ) : (
        <>
          <form onSubmit={handleSubmit} className="adm-panel" style={{ display: 'grid', gap: 16 }}>
            <div className="admin-form-grid">
              <div className="field-group">
                <label htmlFor="pf-name">Nome da peça *</label>
                <input id="pf-name" className="field-input" required value={name} onChange={(e) => setName(e.target.value)} />
              </div>

              <div className="field-group">
                <label htmlFor="pf-cat">Categoria</label>
                <select id="pf-cat" className="field-input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">Sem categoria</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="pf-price">Preço de venda (R$) *</label>
                <input
                  id="pf-price"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  className="field-input"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="pf-promo">Preço promocional (R$)</label>
                <input
                  id="pf-promo"
                  type="number"
                  step="0.01"
                  min="0"
                  className="field-input"
                  value={promoPrice}
                  onChange={(e) => setPromoPrice(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="pf-cost">Custo unitário privado (R$)</label>
                <input
                  id="pf-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  className="field-input"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                />
              </div>
            </div>

            <div className="admin-form-grid">
              <div className="field-group">
                <label htmlFor="pf-weight">Peso (g)</label>
                <input
                  id="pf-weight"
                  type="number"
                  min="1"
                  className="field-input"
                  value={weightGrams}
                  onChange={(e) => setWeightGrams(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label htmlFor="pf-width">Largura (cm)</label>
                <input
                  id="pf-width"
                  type="number"
                  step="0.1"
                  min="1"
                  className="field-input"
                  value={widthCm}
                  onChange={(e) => setWidthCm(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label htmlFor="pf-height">Altura (cm)</label>
                <input
                  id="pf-height"
                  type="number"
                  step="0.1"
                  min="1"
                  className="field-input"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label htmlFor="pf-length">Comprimento (cm)</label>
                <input
                  id="pf-length"
                  type="number"
                  step="0.1"
                  min="1"
                  className="field-input"
                  value={lengthCm}
                  onChange={(e) => setLengthCm(e.target.value)}
                />
              </div>
            </div>

            <div className="admin-form-grid">
              <div className="field-group">
                <label htmlFor="pf-img">URL da imagem (WebP)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <input id="pf-img" className="field-input" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
                  {imageUrl && (
                    <button type="button" className="btn-ghost" onClick={() => void handleRemoveImage()} aria-label="Remover imagem">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
              <div className="field-group">
                <label htmlFor="pf-upload">Enviar imagem .webp (até 5 MB)</label>
                <input
                  id="pf-upload"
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
              <label htmlFor="pf-desc">Descrição</label>
              <textarea
                id="pf-desc"
                rows={3}
                className="field-input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
              <span>Produto ativo no catálogo público</span>
            </label>

            <div>
              <button type="submit" className="btn-brand" disabled={saving}>
                <Save size={16} />
                <span>{saving ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Cadastrar produto'}</span>
              </button>
            </div>
          </form>

          {id && (
            <div className="adm-panel" style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Variações (Tamanho, Cor, SKU e Estoque)</h2>
                <Link to="/admin/estoque" className="btn-ghost" style={{ minHeight: 36 }}>
                  Movimentar estoque
                </Link>
              </div>

              <form onSubmit={handleAddVariant} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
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
                  placeholder="Estoque inicial"
                  className="field-input"
                  style={{ flex: '0 1 130px' }}
                  value={varStock}
                  onChange={(e) => setVarStock(e.target.value)}
                />
                <button type="submit" className="btn-brand" style={{ minHeight: 42 }}>
                  <Plus size={16} />
                  <span>Adicionar</span>
                </button>
              </form>

              {variants.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--paper-subtle)' }}>Nenhuma variação cadastrada nesta peça.</p>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {variants.map((v) => {
                    const isRowEditing = editingVariantId === v.id;
                    const isBusy = variantBusyId === v.id;
                    return (
                      <div key={v.id} className="adm-row-item">
                        {isRowEditing ? (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, width: '100%', alignItems: 'center' }}>
                            <input
                              className="field-input"
                              style={{ flex: '1 1 90px' }}
                              placeholder="Tamanho"
                              value={editSize}
                              onChange={(e) => setEditSize(e.target.value)}
                            />
                            <input
                              className="field-input"
                              style={{ flex: '1 1 100px' }}
                              placeholder="Cor"
                              value={editColor}
                              onChange={(e) => setEditColor(e.target.value)}
                            />
                            <input
                              className="field-input"
                              style={{ flex: '1 1 100px' }}
                              placeholder="SKU"
                              value={editSku}
                              onChange={(e) => setEditSku(e.target.value)}
                            />
                            <button
                              type="button"
                              className="btn-brand"
                              style={{ minHeight: 38, padding: '0 14px' }}
                              disabled={isBusy}
                              onClick={() => void handleSaveVariantEdit(v.id)}
                            >
                              <Save size={14} />
                              <span>Salvar</span>
                            </button>
                            <button
                              type="button"
                              className="btn-ghost"
                              style={{ minHeight: 38, padding: '0 10px' }}
                              onClick={() => setEditingVariantId(null)}
                              aria-label="Cancelar edição"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div>
                              <strong>{[v.size, v.color].filter(Boolean).join(' · ') || 'Padrão'}</strong>
                              {v.sku && <span style={{ color: 'var(--paper-subtle)', marginLeft: 8 }}>SKU: {v.sku}</span>}
                              <span style={{ color: 'var(--brand-300)', marginLeft: 12 }}>{v.stock} un.</span>
                              {!v.active && (
                                <span className="adm-status adm-status--off" style={{ marginLeft: 8 }}>
                                  Inativa
                                </span>
                              )}
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                              <button
                                type="button"
                                className="btn-ghost"
                                style={{ minHeight: 36, padding: '0 10px' }}
                                disabled={isBusy}
                                onClick={() => startEditVariant(v)}
                                aria-label="Editar variação"
                              >
                                <Pencil size={14} />
                                <span>Editar</span>
                              </button>
                              <button
                                type="button"
                                className="btn-ghost"
                                style={{ minHeight: 36, padding: '0 12px' }}
                                disabled={isBusy}
                                onClick={() => void handleToggleVariantActive(v)}
                              >
                                {v.active ? 'Desativar' : 'Ativar'}
                              </button>
                              <button
                                type="button"
                                className="btn-ghost"
                                style={{ minHeight: 36, padding: '0 10px' }}
                                disabled={isBusy}
                                onClick={() => void handleDeleteVariant(v)}
                                aria-label="Remover variação"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </AdminLayout>
  );
}
