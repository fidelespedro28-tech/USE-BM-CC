import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Pencil,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { mapDbError } from '../../lib/adminHelpers';
import { supabase } from '../../lib/supabase';
import type { Product, ProductVariant, StockMovement } from '../../types/catalog';

interface VariantRow extends ProductVariant {
  productName: string;
}

function getMovementMeta(type: StockMovement['movement_type']) {
  switch (type) {
    case 'entrada':
      return { label: 'Entrada', icon: ArrowDownLeft, tone: 'in' as const };
    case 'cancelamento_venda':
      return { label: 'Retorno', icon: ArrowDownLeft, tone: 'in' as const };
    case 'saida':
      return { label: 'Saída', icon: ArrowUpRight, tone: 'out' as const };
    case 'venda':
      return { label: 'Venda', icon: ArrowUpRight, tone: 'out' as const };
    default:
      return { label: 'Ajuste', icon: SlidersHorizontal, tone: 'adj' as const };
  }
}

export function StockPage() {
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [movementType, setMovementType] = useState<'entrada' | 'saida' | 'ajuste'>('entrada');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'low' | 'zero' | 'inactive'>('all');
  const [visibleMovements, setVisibleMovements] = useState(15);

  // Inline edit variant (tamanho, cor, SKU)
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [editSize, setEditSize] = useState('');
  const [editColor, setEditColor] = useState('');
  const [editSku, setEditSku] = useState('');

  // Inline quick stock adjust
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [adjustTarget, setAdjustTarget] = useState('0');
  const [adjustReason, setAdjustReason] = useState('');

  const loadStock = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const [prodRes, varRes, movRes] = await Promise.all([
        supabase.from('products').select('id, name'),
        supabase.from('product_variants').select('*').order('created_at', { ascending: true }),
        supabase.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(100),
      ]);

      if (prodRes.error) throw prodRes.error;
      if (varRes.error) throw varRes.error;
      if (movRes.error) throw movRes.error;

      const prodMap = new Map(
        (prodRes.data ?? ([] as Pick<Product, 'id' | 'name'>[])).map((p) => [p.id, p.name])
      );
      const merged: VariantRow[] = (varRes.data ?? []).map((v) => ({
        ...v,
        productName: prodMap.get(v.product_id) ?? 'Produto',
      }));

      setVariants(merged);
      setMovements(movRes.data ?? []);
      setSelectedVariantId((curr) => {
        if (curr && merged.some((m) => m.id === curr)) return curr;
        return merged[0]?.id ?? '';
      });
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível carregar o estoque e o histórico.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStock();
  }, [loadStock]);

  const variantLabelMap = useMemo(() => {
    return new Map(
      variants.map((v) => [
        v.id,
        `${v.productName} (${[v.size, v.color].filter(Boolean).join(' · ') || 'Padrão'}${
          v.sku ? ` · ${v.sku}` : ''
        })`,
      ])
    );
  }, [variants]);

  const stockSummary = useMemo(() => {
    const activeVariants = variants.filter((v) => v.active);
    const totalUnits = activeVariants.reduce((sum, v) => sum + v.stock, 0);
    const lowCount = activeVariants.filter((v) => v.stock > 0 && v.stock <= 3).length;
    const zeroCount = activeVariants.filter((v) => v.stock === 0).length;
    return {
      totalVariants: activeVariants.length,
      totalUnits,
      lowCount,
      zeroCount,
    };
  }, [variants]);

  const filteredVariants = useMemo(() => {
    return variants.filter((v) => {
      if (filterMode === 'inactive') return !v.active;
      if (!v.active && filterMode !== 'all') return false;
      if (filterMode === 'zero') return v.active && v.stock === 0;
      if (filterMode === 'low') return v.active && v.stock > 0 && v.stock <= 3;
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

    setSubmitting(true);
    setFeedback(null);
    const { error } = await supabase.rpc('adjust_variant_stock', {
      p_variant_id: selectedVariantId,
      p_movement_type: movementType,
      p_quantity: qtyNum,
      p_reason: reason.trim(),
    });
    setSubmitting(false);

    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao movimentar estoque.') });
      return;
    }

    setReason('');
    setFeedback({ type: 'ok', text: 'Movimentação registrada com sucesso.' });
    void loadStock();
  };

  const startInlineAdjust = (v: VariantRow) => {
    setEditingVariantId(null);
    setAdjustingId(v.id);
    setAdjustTarget(String(v.stock));
    setAdjustReason('');
  };

  const handleSaveInlineAdjust = async (v: VariantRow) => {
    if (!supabase) return;
    const targetNum = Math.floor(Number(adjustTarget));
    if (Number.isNaN(targetNum) || targetNum < 0) {
      setFeedback({ type: 'err', text: 'Informe um saldo inteiro maior ou igual a zero.' });
      return;
    }
    if (targetNum === v.stock) {
      setAdjustingId(null);
      return;
    }
    if (!adjustReason.trim()) {
      setFeedback({ type: 'err', text: 'Informe o motivo da correção de saldo.' });
      return;
    }

    setBusyId(v.id);
    const { error } = await supabase.rpc('adjust_variant_stock', {
      p_variant_id: v.id,
      p_movement_type: 'ajuste',
      p_quantity: targetNum,
      p_reason: adjustReason.trim(),
    });
    setBusyId(null);

    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Não foi possível ajustar o saldo.') });
      return;
    }

    setAdjustingId(null);
    setAdjustReason('');
    setFeedback({ type: 'ok', text: `Saldo ajustado de ${v.stock} para ${targetNum} un.` });
    void loadStock();
  };

  const startEditVariant = (v: VariantRow) => {
    setAdjustingId(null);
    setEditingVariantId(v.id);
    setEditSize(v.size ?? '');
    setEditColor(v.color ?? '');
    setEditSku(v.sku ?? '');
  };

  const handleSaveVariantEdit = async (v: VariantRow) => {
    if (!supabase) return;
    if (!editSize.trim() && !editColor.trim() && !editSku.trim()) {
      setFeedback({ type: 'err', text: 'Informe ao menos tamanho, cor ou SKU.' });
      return;
    }
    setBusyId(v.id);
    const { error } = await supabase
      .from('product_variants')
      .update({
        size: editSize.trim(),
        color: editColor.trim(),
        sku: editSku.trim(),
      })
      .eq('id', v.id);
    setBusyId(null);

    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao atualizar dados da variação.') });
      return;
    }
    setEditingVariantId(null);
    setFeedback({ type: 'ok', text: 'Variação atualizada com sucesso.' });
    void loadStock();
  };

  const handleToggleVariantActive = async (v: VariantRow) => {
    if (!supabase) return;
    setBusyId(v.id);
    const { error } = await supabase.from('product_variants').update({ active: !v.active }).eq('id', v.id);
    setBusyId(null);
    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao alterar status da variação.') });
      return;
    }
    setFeedback({ type: 'ok', text: v.active ? 'Variação desativada.' : 'Variação reativada.' });
    void loadStock();
  };

  const handleDeleteVariant = async (v: VariantRow) => {
    if (!supabase) return;
    setBusyId(v.id);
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
            'Esta variação possui movimentações ou vendas vinculadas e não pode ser excluída fisicamente.\n\nDeseja desativá-la para preservar o histórico?'
          )
        ) {
          const { error: deactErr } = await supabase.from('product_variants').update({ active: false }).eq('id', v.id);
          if (deactErr) {
            setFeedback({ type: 'err', text: mapDbError(deactErr, 'Erro ao desativar variação.') });
            return;
          }
          setFeedback({ type: 'ok', text: 'Variação desativada com histórico preservado.' });
          void loadStock();
        } else {
          setFeedback({
            type: 'err',
            text: 'Exclusão física bloqueada: variação possui histórico vinculado. Utilize "Desativar".',
          });
        }
        return;
      }

      if (!window.confirm(`Remover permanentemente a variação "${variantLabelMap.get(v.id)}"?`)) return;

      const { error } = await supabase.from('product_variants').delete().eq('id', v.id);
      if (error) {
        setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao excluir variação.') });
        return;
      }
      setVariants((prev) => prev.filter((row) => row.id !== v.id));
      setFeedback({ type: 'ok', text: 'Variação removida.' });
      void loadStock();
    } finally {
      setBusyId(null);
    }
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

      {/* Resumo centralizado da posição atual */}
      <div className="adm-stock-summary" aria-label="Resumo do estoque">
        <div className="adm-kpi adm-stock-kpi">
          <span>Variações ativas</span>
          <strong>{stockSummary.totalVariants}</strong>
        </div>
        <div className="adm-kpi adm-stock-kpi">
          <span>Unidades disponíveis</span>
          <strong className="adm-gold">{stockSummary.totalUnits}</strong>
        </div>
        <div className="adm-kpi adm-stock-kpi">
          <span>Estoque baixo (1–3)</span>
          <strong>{stockSummary.lowCount}</strong>
        </div>
        <div className="adm-kpi adm-stock-kpi">
          <span>Sem estoque (0)</span>
          <strong>{stockSummary.zeroCount}</strong>
        </div>
      </div>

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
          <button type="submit" className="btn-brand" disabled={submitting || variants.length === 0}>
            {submitting ? 'Registrando...' : 'Registrar movimentação'}
          </button>
        </div>
      </form>

      <div className="adm-panel" style={{ display: 'grid', gap: 14 }}>
        <div className="adm-filter-bar">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Posição atual</h2>
          <div className="category-rail" style={{ justifyContent: 'flex-start' }}>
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
            <button
              type="button"
              className={`category-tab ${filterMode === 'inactive' ? 'category-tab--active' : ''}`}
              onClick={() => setFilterMode('inactive')}
            >
              Inativas
            </button>
          </div>
        </div>

        {loading ? (
          <p style={{ color: 'var(--paper-muted)' }}>Carregando variantes...</p>
        ) : filteredVariants.length === 0 ? (
          <p style={{ color: 'var(--paper-subtle)', margin: 0 }}>Nenhuma variante para este filtro.</p>
        ) : (
          <div className="adm-stock-list">
            {filteredVariants.map((v) => {
              const isBusy = busyId === v.id;
              const isEditingRow = editingVariantId === v.id;
              const isAdjustingRow = adjustingId === v.id;
              return (
                <article key={v.id} className="adm-stock-item">
                  <div className="adm-stock-item__main">
                    <div className="adm-stock-item__title">
                      <strong>{v.productName}</strong>
                      <span className={`adm-status ${v.active ? 'adm-status--ok' : 'adm-status--off'}`}>
                        {v.active ? 'Ativa' : 'Inativa'}
                      </span>
                    </div>
                    <div className="adm-stock-item__meta">
                      <span>{[v.size, v.color].filter(Boolean).join(' · ') || 'Padrão'}</span>
                      <span>SKU: {v.sku || '—'}</span>
                      <strong style={{ color: v.stock === 0 ? '#f87171' : 'var(--brand-300)' }}>
                        {v.stock} un.
                      </strong>
                    </div>
                  </div>

                  <div className="adm-stock-item__actions">
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={isBusy}
                      onClick={() => startInlineAdjust(v)}
                    >
                      <SlidersHorizontal size={14} />
                      <span>Ajustar saldo</span>
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={isBusy}
                      onClick={() => startEditVariant(v)}
                    >
                      <Pencil size={14} />
                      <span>Editar variação</span>
                    </button>
                    <Link to={`/admin/produtos/${v.product_id}`} className="btn-ghost">
                      Editar peça
                    </Link>
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={isBusy}
                      onClick={() => void handleToggleVariantActive(v)}
                    >
                      {v.active ? 'Desativar' : 'Ativar'}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={isBusy}
                      onClick={() => void handleDeleteVariant(v)}
                      aria-label={`Excluir ${variantLabelMap.get(v.id)}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {isAdjustingRow && (
                    <div className="adm-stock-inline">
                      <input
                        type="number"
                        min="0"
                        className="field-input"
                        style={{ flex: '0 1 110px' }}
                        aria-label="Novo saldo"
                        value={adjustTarget}
                        onChange={(e) => setAdjustTarget(e.target.value)}
                      />
                      <input
                        type="text"
                        className="field-input"
                        style={{ flex: '2 1 180px' }}
                        placeholder="Motivo do ajuste *"
                        value={adjustReason}
                        onChange={(e) => setAdjustReason(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn-brand"
                        disabled={isBusy}
                        onClick={() => void handleSaveInlineAdjust(v)}
                      >
                        <Check size={14} />
                        <span>Aplicar</span>
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => setAdjustingId(null)}
                        aria-label="Cancelar ajuste"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}

                  {isEditingRow && (
                    <div className="adm-stock-inline">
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
                        style={{ flex: '1 1 110px' }}
                        placeholder="SKU"
                        value={editSku}
                        onChange={(e) => setEditSku(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn-brand"
                        disabled={isBusy}
                        onClick={() => void handleSaveVariantEdit(v)}
                      >
                        <Check size={14} />
                        <span>Salvar</span>
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => setEditingVariantId(null)}
                        aria-label="Cancelar edição"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Histórico estilo extrato bancário */}
      <div className="adm-panel" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Extrato de movimentações</h2>
        {movements.length === 0 ? (
          <p style={{ color: 'var(--paper-subtle)', margin: 0 }}>Nenhuma movimentação registrada ainda.</p>
        ) : (
          <>
            <div className="adm-ledger" role="list" aria-label="Histórico de movimentações">
              {movements.slice(0, visibleMovements).map((m) => {
                const meta = getMovementMeta(m.movement_type);
                const Icon = meta.icon;
                const signedDelta = m.quantity_delta > 0 ? `+${m.quantity_delta}` : String(m.quantity_delta);
                return (
                  <div key={m.id} className="adm-ledger-row" role="listitem">
                    <div className="adm-ledger-row__left">
                      <span className={`adm-ledger-badge adm-ledger-badge--${meta.tone}`}>
                        <Icon size={13} aria-hidden="true" />
                        <span>{meta.label}</span>
                      </span>
                      <div className="adm-ledger-row__text">
                        <strong>{variantLabelMap.get(m.variant_id) ?? m.variant_id.slice(0, 8)}</strong>
                        <span>
                          {m.reason || 'Sem motivo informado'}
                          {m.reference_id ? ` · Ref #${m.reference_id.slice(0, 8)}` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="adm-ledger-row__right">
                      <strong className={`adm-ledger-delta adm-ledger-delta--${meta.tone}`}>
                        {signedDelta} un.
                      </strong>
                      <span className="adm-ledger-sub">
                        {m.previous_stock} → {m.new_stock} ·{' '}
                        {new Date(m.created_at).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {movements.length > visibleMovements && (
              <div>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setVisibleMovements((n) => n + 20)}
                >
                  Carregar mais ({movements.length - visibleMovements} restantes)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}
