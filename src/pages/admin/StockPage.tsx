import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { mapDbError } from '../../lib/adminHelpers';
import { supabase } from '../../lib/supabase';
import type { Product, ProductVariant, StockMovement } from '../../types/catalog';

interface VariantRow extends ProductVariant {
  productName: string;
}

export function StockPage() {
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [movementType, setMovementType] = useState<'entrada' | 'saida' | 'ajuste'>('entrada');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'low' | 'zero'>('all');

  const loadStock = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const [prodRes, varRes, movRes] = await Promise.all([
        supabase.from('products').select('id, name'),
        supabase.from('product_variants').select('*').order('created_at', { ascending: true }),
        supabase.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(50),
      ]);

      if (prodRes.error) throw prodRes.error;
      if (varRes.error) throw varRes.error;
      if (movRes.error) throw movRes.error;

      const prodMap = new Map((prodRes.data ?? ([] as Pick<Product, 'id' | 'name'>[])).map((p) => [p.id, p.name]));
      const merged: VariantRow[] = (varRes.data ?? []).map((v) => ({
        ...v,
        productName: prodMap.get(v.product_id) ?? 'Produto',
      }));

      setVariants(merged);
      setMovements(movRes.data ?? []);
      if (!selectedVariantId && merged.length > 0) {
        setSelectedVariantId(merged[0].id);
      }
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível carregar o estoque.' });
    } finally {
      setLoading(false);
    }
  }, [selectedVariantId]);

  useEffect(() => {
    void loadStock();
  }, [loadStock]);

  const variantLabelMap = useMemo(() => {
    return new Map(
      variants.map((v) => [
        v.id,
        `${v.productName} (${[v.size, v.color].filter(Boolean).join(' · ') || 'Padrão'}${v.sku ? ` · ${v.sku}` : ''})`,
      ])
    );
  }, [variants]);

  const filteredVariants = useMemo(() => {
    return variants.filter((v) => {
      if (filterMode === 'zero') return v.stock === 0;
      if (filterMode === 'low') return v.stock > 0 && v.stock <= 3;
      return true;
    });
  }, [variants, filterMode]);

  const handleAdjust = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !selectedVariantId) return;
    const qtyNum = Math.floor(Number(quantity));
    if (Number.isNaN(qtyNum) || (movementType !== 'ajuste' && qtyNum <= 0) || qtyNum < 0) {
      setFeedback({ type: 'err', text: 'Informe uma quantidade inteira válida.' });
      return;
    }
    if (!reason.trim()) {
      setFeedback({ type: 'err', text: 'Informe o motivo da movimentação.' });
      return;
    }

    const { error } = await supabase.rpc('adjust_variant_stock', {
      p_variant_id: selectedVariantId,
      p_movement_type: movementType,
      p_quantity: qtyNum,
      p_reason: reason.trim(),
    });

    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao movimentar estoque.') });
      return;
    }

    setReason('');
    setFeedback({ type: 'ok', text: 'Movimentação registrada com sucesso.' });
    void loadStock();
  };

  return (
    <AdminLayout
      title="Estoque por Variante"
      subtitle="Controle por combinação de produto, tamanho, cor e SKU com histórico completo."
    >
      {feedback && (
        <div className={`adm-alert ${feedback.type === 'ok' ? 'adm-alert--ok' : 'adm-alert--err'}`} role="status">
          {feedback.text}
        </div>
      )}

      <form onSubmit={handleAdjust} className="adm-panel" style={{ display: 'grid', gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Registrar movimentação</h2>
        <div className="admin-form-grid">
          <div className="field-group">
            <label htmlFor="st-var">Variante / SKU</label>
            <select
              id="st-var"
              className="field-input"
              value={selectedVariantId}
              onChange={(e) => setSelectedVariantId(e.target.value)}
            >
              {variants.length === 0 && <option value="">Nenhuma variante cadastrada</option>}
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {variantLabelMap.get(v.id)} — {v.stock} un.
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="st-type">Tipo</label>
            <select
              id="st-type"
              className="field-input"
              value={movementType}
              onChange={(e) => setMovementType(e.target.value as 'entrada' | 'saida' | 'ajuste')}
            >
              <option value="entrada">Entrada (+)</option>
              <option value="saida">Saída (-)</option>
              <option value="ajuste">Ajuste para quantidade exata (=)</option>
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="st-qty">{movementType === 'ajuste' ? 'Novo estoque' : 'Quantidade'}</label>
            <input
              id="st-qty"
              type="number"
              min={movementType === 'ajuste' ? 0 : 1}
              className="field-input"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="st-reason">Motivo *</label>
            <input
              id="st-reason"
              className="field-input"
              placeholder="Ex.: Reposição fornecedor, conferência, avaria"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>

        <div>
          <button type="submit" className="btn-brand" disabled={variants.length === 0}>
            Registrar movimentação
          </button>
        </div>
      </form>

      <div className="adm-panel" style={{ display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Posição atual</h2>
          <div className="category-rail">
            <button
              type="button"
              className={`category-tab ${filterMode === 'all' ? 'category-tab--active' : ''}`}
              onClick={() => setFilterMode('all')}
            >
              Todas ({variants.length})
            </button>
            <button
              type="button"
              className={`category-tab ${filterMode === 'low' ? 'category-tab--active' : ''}`}
              onClick={() => setFilterMode('low')}
            >
              Baixo (1–3)
            </button>
            <button
              type="button"
              className={`category-tab ${filterMode === 'zero' ? 'category-tab--active' : ''}`}
              onClick={() => setFilterMode('zero')}
            >
              Sem estoque (0)
            </button>
          </div>
        </div>

        {loading ? (
          <p style={{ color: 'var(--paper-muted)' }}>Carregando variantes...</p>
        ) : filteredVariants.length === 0 ? (
          <p style={{ color: 'var(--paper-subtle)', margin: 0 }}>Nenhuma variante para este filtro.</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Tamanho / Cor</th>
                  <th>SKU</th>
                  <th>Quantidade</th>
                </tr>
              </thead>
              <tbody>
                {filteredVariants.map((v) => (
                  <tr key={v.id}>
                    <td data-label="Produto">{v.productName}</td>
                    <td data-label="Variação">{[v.size, v.color].filter(Boolean).join(' · ') || 'Padrão'}</td>
                    <td data-label="SKU">{v.sku || '—'}</td>
                    <td data-label="Estoque">
                      <strong style={{ color: v.stock === 0 ? '#f87171' : 'var(--brand-300)' }}>{v.stock} un.</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="adm-panel" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Histórico de movimentações</h2>
        {movements.length === 0 ? (
          <p style={{ color: 'var(--paper-subtle)', margin: 0 }}>Nenhuma movimentação registrada ainda.</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Variante</th>
                  <th>Tipo</th>
                  <th>Delta</th>
                  <th>Saldo</th>
                  <th>Motivo</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td data-label="Data">{new Date(m.created_at).toLocaleString('pt-BR')}</td>
                    <td data-label="Variante">{variantLabelMap.get(m.variant_id) ?? m.variant_id.slice(0, 8)}</td>
                    <td data-label="Tipo">{m.movement_type}</td>
                    <td data-label="Delta">{m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}</td>
                    <td data-label="Saldo">
                      {m.previous_stock} → {m.new_stock}
                    </td>
                    <td data-label="Motivo">{m.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
