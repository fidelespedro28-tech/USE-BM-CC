import { useState } from 'react';
import { Check, Copy, Minus, Plus, Trash2, Truck, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatCep, formatCurrency } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { ShippingQuote, StoreSettings } from '../types/catalog';

interface CartDrawerProps {
  settings: StoreSettings;
}

export function CartDrawer({ settings }: CartDrawerProps) {
  const { items, subtotal, isOpen, closeCart, updateQuantity, removeItem } = useCart();
  const [cep, setCep] = useState('');
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingMessage, setShippingMessage] = useState<string | null>(null);
  const [quotes, setQuotes] = useState<ShippingQuote[]>([]);
  const [selectedQuote, setSelectedQuote] = useState<ShippingQuote | null>(null);
  const [copied, setCopied] = useState(false);
  const [customerNote, setCustomerNote] = useState('');

  if (!isOpen) return null;

  const cleanCep = cep.replace(/\D/g, '');
  const cleanWaNumber = (settings.whatsapp_number ?? '').replace(/\D/g, '');
  const hasDirectWaNumber = cleanWaNumber.length >= 10;

  const handleCalculateShipping = async () => {
    if (cleanCep.length !== 8) {
      setShippingMessage('Informe um CEP válido com 8 dígitos.');
      setQuotes([]);
      setSelectedQuote(null);
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setShippingMessage(
        'Cotação automática indisponível no momento. Você pode consultar o frete diretamente pelo WhatsApp.'
      );
      return;
    }

    setShippingLoading(true);
    setShippingMessage(null);
    setQuotes([]);
    setSelectedQuote(null);

    try {
      const { data, error } = await supabase.functions.invoke('calculate-shipping', {
        body: {
          destinationCep: cleanCep,
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        },
      });

      if (error || !data) {
        setShippingMessage('Não foi possível consultar o frete agora. Consulte pelo WhatsApp.');
        return;
      }

      if (!data.available) {
        setShippingMessage(
          data.reason || 'Cotação indisponível até a configuração da loja. Consulte o frete no WhatsApp.'
        );
        return;
      }

      const list: ShippingQuote[] = Array.isArray(data.quotes) ? data.quotes : [];
      setQuotes(list);
      if (list.length > 0) setSelectedQuote(list[0]);
    } catch {
      setShippingMessage('Erro ao consultar o frete. Consulte diretamente pelo WhatsApp.');
    } finally {
      setShippingLoading(false);
    }
  };

  const buildOrderSummary = () => {
    const lines = [
      `Olá, ${settings.store_name}! Gostaria de consultar a disponibilidade deste pedido:`,
      '',
      ...items.map((item) => {
        const variation = [item.size, item.color].filter(Boolean).join(' · ');
        const skuText = item.sku ? ` [SKU: ${item.sku}]` : '';
        return `• ${item.quantity}x ${item.name}${variation ? ` (${variation})` : ''}${skuText} — ${formatCurrency(
          item.unitPrice
        )} un. (Subtotal: ${formatCurrency(item.unitPrice * item.quantity)})`;
      }),
      '',
      `Subtotal das peças: ${formatCurrency(subtotal)}`,
    ];

    if (cleanCep.length === 8) {
      lines.push(`CEP de destino: ${formatCep(cleanCep)}`);
    }

    if (selectedQuote) {
      lines.push(
        `Frete cotado (${[selectedQuote.company, selectedQuote.name].filter(Boolean).join(' - ')}): ${formatCurrency(
          selectedQuote.price
        )} (${selectedQuote.deliveryDays} dias úteis)`
      );
      lines.push(`Total estimado: ${formatCurrency(subtotal + selectedQuote.price)}`);
    } else {
      lines.push('Frete a confirmar com a loja');
      lines.push(`Total estimado das peças: ${formatCurrency(subtotal)}`);
    }

    if (customerNote.trim()) {
      lines.push(`Observação: ${customerNote.trim()}`);
    }

    lines.push('', 'Aguardo confirmação de disponibilidade e condições.');
    return lines.join('\n');
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildOrderSummary());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleOpenWhatsApp = () => {
    const summary = buildOrderSummary();
    const targetUrl = hasDirectWaNumber
      ? `https://wa.me/${cleanWaNumber}?text=${encodeURIComponent(summary)}`
      : settings.whatsapp_url;

    // Abre sincronamente no clique do usuário para evitar bloqueio de pop-up em mobile/desktop
    window.open(targetUrl, '_blank', 'noopener,noreferrer');

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(summary)
        .then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2500);
        })
        .catch(() => undefined);
    }

    // Registra solicitação inicial via Edge Function autoritativa (NÃO confirma venda e NÃO baixa estoque)
    if (isSupabaseConfigured && supabase && items.length > 0) {
      void supabase.functions.invoke('submit-inquiry', {
        body: {
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
          destinationCep: cleanCep,
          selectedQuote,
          customerNote: customerNote.trim(),
        },
      });
    }
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Resumo do pedido"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeCart();
      }}
    >
      <div className="drawer-panel">
        <div className="drawer-head">
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Seu pedido</h2>
          <button type="button" className="navbar__menu-btn" style={{ display: 'grid' }} onClick={closeCart} aria-label="Fechar pedido">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 12px', color: 'var(--paper-muted)' }}>
              <p style={{ margin: 0 }}>Seu pedido ainda está vazio.</p>
              <p style={{ margin: '8px 0 0', fontSize: '0.88rem' }}>
                Escolha uma peça no catálogo para montar sua lista.
              </p>
            </div>
          ) : (
            <>
              {items.map((item) => {
                const variation = [item.size, item.color].filter(Boolean).join(' · ');
                return (
                  <div key={item.variantId} className="cart-item">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} width={68} height={82} />
                    ) : (
                      <div
                        style={{
                          width: 68,
                          height: 82,
                          borderRadius: 10,
                          background: 'var(--ink-900)',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: '0.72rem',
                          color: 'var(--paper-subtle)',
                        }}
                      >
                        Sem foto
                      </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong style={{ fontSize: '0.94rem' }}>{item.name}</strong>
                        <button
                          type="button"
                          onClick={() => removeItem(item.variantId)}
                          aria-label={`Remover ${item.name}`}
                          style={{ border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--paper-subtle)' }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      {variation && (
                        <span style={{ fontSize: '0.8rem', color: 'var(--paper-muted)' }}>{variation}</span>
                      )}

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                        <div className="qty-control">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                            aria-label="Diminuir"
                          >
                            <Minus size={13} />
                          </button>
                          <span style={{ fontSize: '0.85rem' }}>{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                            disabled={item.quantity >= item.maxStock}
                            aria-label="Aumentar"
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        <span style={{ fontWeight: 700, color: 'var(--brand-300)', fontSize: '0.92rem' }}>
                          {formatCurrency(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Consulta de frete real */}
              <div style={{ padding: 14, borderRadius: 14, border: '1px solid var(--edge)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <Truck size={16} color="var(--brand-300)" />
                  <strong style={{ fontSize: '0.9rem' }}>Consultar frete</strong>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="field-input"
                    placeholder="00000-000"
                    value={cep}
                    onChange={(e) => setCep(formatCep(e.target.value))}
                    aria-label="CEP de destino"
                  />
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ minHeight: 42, whiteSpace: 'nowrap' }}
                    onClick={handleCalculateShipping}
                    disabled={shippingLoading}
                  >
                    {shippingLoading ? 'Consultando...' : 'Calcular'}
                  </button>
                </div>

                {shippingMessage && (
                  <p style={{ margin: '10px 0 0', fontSize: '0.82rem', color: 'var(--paper-muted)' }}>
                    {shippingMessage}
                  </p>
                )}

                {quotes.length > 0 && (
                  <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
                    {quotes.map((q) => (
                      <label
                        key={q.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          padding: '8px 10px',
                          borderRadius: 10,
                          border:
                            selectedQuote?.id === q.id
                              ? '1px solid var(--brand-500)'
                              : '1px solid var(--edge)',
                          cursor: 'pointer',
                          fontSize: '0.84rem',
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <input
                            type="radio"
                            name="shipping-quote"
                            checked={selectedQuote?.id === q.id}
                            onChange={() => setSelectedQuote(q)}
                          />
                          <span>
                            {q.company} · {q.name} ({q.deliveryDays}d)
                          </span>
                        </span>
                        <strong>{formatCurrency(q.price)}</strong>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="field-group">
                <label htmlFor="customer-note">Observação (opcional)</label>
                <input
                  id="customer-note"
                  type="text"
                  className="field-input"
                  placeholder="Ex.: preferência de entrega ou dúvida sobre medida"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                />
              </div>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="drawer-foot">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.92rem' }}>
              <span style={{ color: 'var(--paper-muted)' }}>Subtotal</span>
              <strong>{formatCurrency(subtotal)}</strong>
            </div>

            {selectedQuote && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.92rem' }}>
                <span style={{ color: 'var(--paper-muted)' }}>Frete ({selectedQuote.name})</span>
                <strong>{formatCurrency(selectedQuote.price)}</strong>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.05rem' }}>
              <strong>Total estimado</strong>
              <strong style={{ color: 'var(--brand-300)' }}>
                {formatCurrency(subtotal + (selectedQuote?.price ?? 0))}
              </strong>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn-ghost" onClick={handleCopySummary} style={{ flex: '1 1 160px', minHeight: 44 }}>
                {copied ? <Check size={16} /> : <Copy size={16} />}
                <span>{copied ? 'Resumo copiado' : 'Copiar resumo do pedido'}</span>
              </button>
              <button type="button" className="btn-brand" onClick={handleOpenWhatsApp} style={{ flex: '1.4 1 190px', minHeight: 44 }}>
                Enviar pedido pelo WhatsApp
              </button>
            </div>

            <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--paper-subtle)', textAlign: 'center' }}>
              {hasDirectWaNumber
                ? 'Disponibilidade, frete e condições finais são confirmados pela loja no WhatsApp.'
                : 'Número direto não configurado: copie o resumo do pedido e envie no link oficial do WhatsApp.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
