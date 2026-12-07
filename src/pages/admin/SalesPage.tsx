import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { mapDbError } from '../../lib/adminHelpers';
import { formatCep, formatCurrency } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import type { OrderInquiry, OrderInquiryStatus, Product, ProductVariant, Sale, SaleItem } from '../../types/catalog';

interface VariantOption extends ProductVariant {
  productName: string;
  unitPrice: number;
}

export function SalesPage() {
  const [inquiries, setInquiries] = useState<OrderInquiry[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [variants, setVariants] = useState<VariantOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [tab, setTab] = useState<'inquiries' | 'sales'>('inquiries');

  // Modal/painel de confirmação de venda (a partir de consulta ou venda direta)
  const [confirmInquiry, setConfirmInquiry] = useState<OrderInquiry | null>(null);
  const [confirmItems, setConfirmItems] = useState<{ variantId: string; quantity: number }[]>([]);
  const [shippingAmount, setShippingAmount] = useState('0');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [customerName, setCustomerName] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [confirming, setConfirming] = useState(false);

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const [inqRes, saleRes, saleItemsRes, prodRes, varRes] = await Promise.all([
        supabase.from('order_inquiries').select('*').order('created_at', { ascending: false }).limit(80),
        supabase.from('sales').select('*').order('confirmed_at', { ascending: false }).limit(80),
        supabase.from('sale_items').select('*'),
        supabase.from('products').select('id, name, price, promo_price'),
        supabase.from('product_variants').select('*').eq('active', true),
      ]);

      if (inqRes.error) throw inqRes.error;
      if (saleRes.error) throw saleRes.error;
      if (saleItemsRes.error) throw saleItemsRes.error;
      if (prodRes.error) throw prodRes.error;
      if (varRes.error) throw varRes.error;

      const itemsBySale = new Map<string, SaleItem[]>();
      for (const si of saleItemsRes.data ?? []) {
        const list = itemsBySale.get(si.sale_id) ?? [];
        list.push({
          ...si,
          unit_price: Number(si.unit_price),
          unit_cost: Number(si.unit_cost),
          line_total: Number(si.line_total),
          line_cost: Number(si.line_cost),
        });
        itemsBySale.set(si.sale_id, list);
      }

      const prodMap = new Map(
        (prodRes.data ?? ([] as Pick<Product, 'id' | 'name' | 'price' | 'promo_price'>[])).map((p) => [p.id, p])
      );

      setVariants(
        (varRes.data ?? []).map((v) => {
          const p = prodMap.get(v.product_id);
          return {
            ...v,
            productName: p?.name ?? 'Produto',
            unitPrice: p ? Number(p.promo_price ?? p.price) : 0,
          };
        })
      );

      setInquiries((inqRes.data ?? []) as OrderInquiry[]);
      setSales(
        (saleRes.data ?? []).map((s) => ({
          ...s,
          subtotal: Number(s.subtotal),
          shipping_amount: Number(s.shipping_amount),
          discount_amount: Number(s.discount_amount),
          total_amount: Number(s.total_amount),
          total_cost: Number(s.total_cost),
          items: itemsBySale.get(s.id) ?? [],
        }))
      );
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível carregar consultas e vendas.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openConfirmFromInquiry = (inq: OrderInquiry) => {
    setConfirmInquiry(inq);
    const mapped = (Array.isArray(inq.items) ? inq.items : [])
      .filter((i) => i.variantId && i.quantity > 0)
      .map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
    setConfirmItems(mapped);
    setShippingAmount(inq.shipping_quote ? String(inq.shipping_quote.price) : '0');
    setDiscountAmount('0');
    setCustomerName('');
    setCustomerNote(inq.customer_note ?? '');
  };

  const openManualSale = () => {
    const firstAvailable = variants.find((v) => v.stock > 0);
    setConfirmInquiry({
      id: '',
      items: [],
      subtotal: 0,
      destination_cep: '',
      shipping_quote: null,
      customer_note: '',
      status: 'recebido',
      created_at: new Date().toISOString(),
    });
    setConfirmItems(firstAvailable ? [{ variantId: firstAvailable.id, quantity: 1 }] : []);
    setShippingAmount('0');
    setDiscountAmount('0');
    setCustomerName('');
    setCustomerNote('');
  };

  const handleConfirmSale = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !confirmInquiry) return;
    if (confirmItems.length === 0) {
      setFeedback({ type: 'err', text: 'Adicione ao menos uma variante com estoque para confirmar a venda.' });
      return;
    }

    setConfirming(true);
    setFeedback(null);
    const { data, error } = await supabase.rpc('confirm_sale', {
      p_inquiry_id: confirmInquiry.id || null,
      p_items: confirmItems,
      p_shipping_amount: Math.max(0, Number(shippingAmount) || 0),
      p_discount_amount: Math.max(0, Number(discountAmount) || 0),
      p_customer_name: customerName.trim(),
      p_customer_note: customerNote.trim(),
    });

    setConfirming(false);

    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao confirmar venda.') });
      return;
    }

    setConfirmInquiry(null);
    setFeedback({
      type: 'ok',
      text: `Venda #${String(data).slice(0, 8)} confirmada! Estoque e financeiro atualizados atomicamente.`,
    });
    setTab('sales');
    void loadAll();
  };

  const handleInquiryStatus = async (id: string, status: OrderInquiryStatus) => {
    if (!supabase) return;
    if (status === 'venda_confirmada') {
      const target = inquiries.find((i) => i.id === id);
      if (target) openConfirmFromInquiry(target);
      return;
    }
    const { error } = await supabase.from('order_inquiries').update({ status }).eq('id', id);
    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao atualizar status da consulta.') });
      return;
    }
    void loadAll();
  };

  const handleCancelSale = async (sale: Sale) => {
    if (!supabase) return;
    const reason = window.prompt(`Motivo do cancelamento da venda #${sale.id.slice(0, 8)}:`, 'Cancelado pelo administrador');
    if (reason === null) return;
    const { error } = await supabase.rpc('cancel_sale', { p_sale_id: sale.id, p_reason: reason });
    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao cancelar venda.') });
      return;
    }
    setFeedback({ type: 'ok', text: `Venda #${sale.id.slice(0, 8)} cancelada com devolução de estoque e estorno.` });
    void loadAll();
  };

  return (
    <AdminLayout
      title="Consultas e Vendas"
      subtitle="Consultas enviadas pelo WhatsApp só viram vendas quando você confirmar após a negociação."
      actions={
        <button type="button" className="btn-brand" style={{ minHeight: 42 }} onClick={openManualSale}>
          Registrar venda direta
        </button>
      }
    >
      {feedback && (
        <div className={`adm-alert ${feedback.type === 'ok' ? 'adm-alert--ok' : 'adm-alert--err'}`} role="status">
          {feedback.text}
        </div>
      )}

      <div className="category-rail" style={{ justifyContent: 'flex-start' }}>
        <button
          type="button"
          className={`category-tab ${tab === 'inquiries' ? 'category-tab--active' : ''}`}
          onClick={() => setTab('inquiries')}
        >
          Consultas WhatsApp ({inquiries.length})
        </button>
        <button
          type="button"
          className={`category-tab ${tab === 'sales' ? 'category-tab--active' : ''}`}
          onClick={() => setTab('sales')}
        >
          Vendas ({sales.length})
        </button>
      </div>

      {confirmInquiry && (
        <form onSubmit={handleConfirmSale} className="adm-panel" style={{ display: 'grid', gap: 14, borderColor: 'var(--brand-500)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
              {confirmInquiry.id ? `Confirmar venda da consulta #${confirmInquiry.id.slice(0, 8)}` : 'Registrar venda confirmada'}
            </h2>
            <button type="button" className="btn-ghost" onClick={() => setConfirmInquiry(null)}>
              Cancelar
            </button>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            {confirmItems.map((ci, idx) => (
              <div key={idx} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                <select
                  className="field-input"
                  style={{ flex: '2 1 min(100%, 240px)', minWidth: 0 }}
                  value={ci.variantId}
                  onChange={(e) =>
                    setConfirmItems((prev) => prev.map((row, i) => (i === idx ? { ...row, variantId: e.target.value } : row)))
                  }
                >
                  {variants.map((v) => (
                    <option key={v.id} value={v.id} disabled={v.stock <= 0}>
                      {v.productName} ({[v.size, v.color].filter(Boolean).join(' · ') || 'Padrão'}) — {v.stock} un. —{' '}
                      {formatCurrency(v.unitPrice)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  className="field-input"
                  style={{ width: 90 }}
                  value={ci.quantity}
                  onChange={(e) =>
                    setConfirmItems((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, quantity: Math.max(1, Number(e.target.value) || 1) } : row))
                    )
                  }
                />
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setConfirmItems((prev) => prev.filter((_, i) => i !== idx))}
                >
                  Remover
                </button>
              </div>
            ))}

            <div>
              <button
                type="button"
                className="btn-ghost"
                disabled={variants.filter((v) => v.stock > 0).length === 0}
                onClick={() => {
                  const first = variants.find((v) => v.stock > 0);
                  if (first) setConfirmItems((prev) => [...prev, { variantId: first.id, quantity: 1 }]);
                }}
              >
                + Adicionar item
              </button>
            </div>
          </div>

          <div className="admin-form-grid">
            <div className="field-group">
              <label>Frete cobrado (R$)</label>
              <input type="number" step="0.01" min="0" className="field-input" value={shippingAmount} onChange={(e) => setShippingAmount(e.target.value)} />
            </div>
            <div className="field-group">
              <label>Desconto (R$)</label>
              <input type="number" step="0.01" min="0" className="field-input" value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} />
            </div>
            <div className="field-group">
              <label>Cliente (opcional)</label>
              <input className="field-input" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
            </div>
            <div className="field-group">
              <label>Observação</label>
              <input className="field-input" value={customerNote} onChange={(e) => setCustomerNote(e.target.value)} />
            </div>
          </div>

          <div>
            <button type="submit" className="btn-brand" disabled={confirming}>
              {confirming ? 'Confirmando...' : 'Confirmar venda e baixar estoque'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="adm-panel">Carregando registros...</div>
      ) : tab === 'inquiries' ? (
        inquiries.length === 0 ? (
          <div className="adm-panel adm-empty">Nenhuma consulta recebida pelo catálogo ainda.</div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {inquiries.map((inq) => (
              <article key={inq.id} className="adm-panel" style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
                  <div>
                    <strong>{new Date(inq.created_at).toLocaleString('pt-BR')}</strong> · Subtotal{' '}
                    <strong style={{ color: 'var(--brand-300)' }}>{formatCurrency(Number(inq.subtotal))}</strong>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <select
                      className="field-input"
                      style={{ width: 'min(100%, 190px)', minHeight: 44 }}
                      value={inq.status}
                      disabled={inq.status === 'venda_confirmada'}
                      onChange={(e) => void handleInquiryStatus(inq.id, e.target.value as OrderInquiryStatus)}
                    >
                      <option value="recebido">Recebido (WhatsApp)</option>
                      <option value="em_atendimento">Em atendimento</option>
                      <option value="venda_confirmada">Venda confirmada</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                    {inq.status !== 'venda_confirmada' && (
                      <button type="button" className="btn-brand" style={{ minHeight: 38, padding: '0 16px' }} onClick={() => openConfirmFromInquiry(inq)}>
                        Confirmar venda
                      </button>
                    )}
                  </div>
                </div>
                {inq.destination_cep && (
                  <div style={{ fontSize: '0.85rem', color: 'var(--paper-muted)' }}>
                    CEP destino: {formatCep(inq.destination_cep)}
                  </div>
                )}
                <div style={{ fontSize: '0.86rem', color: 'var(--paper-muted)' }}>
                  {Array.isArray(inq.items) &&
                    inq.items.map((item, i) => (
                      <div key={i}>
                        • {item.quantity}x {item.name} ({[item.size, item.color].filter(Boolean).join(' · ')}) —{' '}
                        {formatCurrency(item.unitPrice * item.quantity)}
                      </div>
                    ))}
                </div>
              </article>
            ))}
          </div>
        )
      ) : sales.length === 0 ? (
        <div className="adm-panel adm-empty">Nenhuma venda confirmada registrada ainda.</div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {sales.map((sale) => (
            <article key={sale.id} className="adm-panel" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
                <div>
                  <strong>Venda #{sale.id.slice(0, 8)}</strong> · {new Date(sale.confirmed_at).toLocaleString('pt-BR')}
                  {sale.customer_name && ` · ${sale.customer_name}`}
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span className={`adm-status ${sale.status === 'confirmada' ? 'adm-status--ok' : 'adm-status--off'}`}>
                    {sale.status === 'confirmada' ? 'Confirmada' : 'Cancelada'}
                  </span>
                  <strong style={{ color: 'var(--brand-300)' }}>{formatCurrency(sale.total_amount)}</strong>
                  {sale.status === 'confirmada' && (
                    <button type="button" className="btn-ghost" style={{ minHeight: 36 }} onClick={() => void handleCancelSale(sale)}>
                      Cancelar venda
                    </button>
                  )}
                </div>
              </div>
              <div style={{ fontSize: '0.86rem', color: 'var(--paper-muted)' }}>
                {(sale.items ?? []).map((it) => (
                  <div key={it.id}>
                    • {it.quantity}x {it.product_name} ({[it.size, it.color].filter(Boolean).join(' · ')}) —{' '}
                    {formatCurrency(it.line_total)}
                  </div>
                ))}
              </div>
              {sale.status === 'cancelada' && sale.cancel_reason && (
                <div style={{ fontSize: '0.82rem', color: '#f87171' }}>Motivo do cancelamento: {sale.cancel_reason}</div>
              )}
            </article>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
