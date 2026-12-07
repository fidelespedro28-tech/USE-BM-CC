import { useState, type CSSProperties } from 'react';
import { MapPin, MessageCircle, Plus, ShoppingBag, Truck } from 'lucide-react';
import type { StoreSettings } from '../types/catalog';

const FAQ_ITEMS = [
  {
    q: 'Como funciona o pedido pelo catálogo?',
    a: 'Você escolhe as peças, seleciona tamanho e cor disponíveis e envia o resumo para o WhatsApp oficial da USE BM. O atendimento confirma disponibilidade e combina o envio diretamente com você.',
  },
  {
    q: 'Vocês enviam para fora de Tocantinópolis?',
    a: 'Sim. A USE BM atende em Tocantinópolis - TO e envia para todo o Brasil.',
  },
  {
    q: 'O valor do frete já é calculado na hora?',
    a: 'Quando a cotação automática estiver configurada para as peças do seu pedido, o valor aparece após informar o CEP. Caso contrário, você envia o pedido normalmente e consulta o frete direto com a loja.',
  },
  {
    q: 'Adicionar ao pedido reserva a peça no estoque?',
    a: 'Não. A reserva e a confirmação da compra acontecem somente após o atendimento no WhatsApp.',
  },
];

export function FaqAndFooter({ settings }: { settings: StoreSettings }) {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  return (
    <>
      <section id="como-funciona" className="section section--alt section--stack">
        <div className="container">
          <div className="section-head">
            <p className="section-head__eyebrow">Como funciona</p>
            <h2 className="section-head__title">Do catálogo ao seu endereço em 3 passos</h2>
            <p className="section-head__desc">
              Sem cadastro demorado: monte seu pedido aqui e finalize o atendimento direto com a loja.
            </p>
          </div>

          <div className="steps-stack">
            <div className="step-item step-stack-card" style={{ '--stack-index': 0 } as CSSProperties}>
              <span className="step-item__num">01</span>
              <ShoppingBag size={18} color="var(--brand-300)" />
              <h3>Escolha as peças</h3>
              <p>Selecione modelo, tamanho e cor disponíveis no catálogo.</p>
            </div>

            <div className="step-item step-stack-card" style={{ '--stack-index': 1 } as CSSProperties}>
              <span className="step-item__num">02</span>
              <Truck size={18} color="var(--brand-300)" />
              <h3>Consulte o frete</h3>
              <p>Informe seu CEP no pedido para consultar envio quando disponível.</p>
            </div>

            <div className="step-item step-stack-card" style={{ '--stack-index': 2 } as CSSProperties}>
              <span className="step-item__num">03</span>
              <MessageCircle size={18} color="var(--brand-300)" />
              <h3>Confirme no WhatsApp</h3>
              <p>Envie o resumo pronto para a USE BM confirmar disponibilidade e envio.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="duvidas" className="section">
        <div className="container">
          <div className="section-head">
            <p className="section-head__eyebrow">Dúvidas frequentes</p>
            <h2 className="section-head__title">Antes de enviar seu pedido</h2>
          </div>

          <div className="faq-list">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const panelId = `faq-panel-${idx}`;
              return (
                <div key={item.q} className={`faq-item ${isOpen ? 'faq-item--open' : ''}`}>
                  <button
                    type="button"
                    className="faq-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  >
                    <span>{item.q}</span>
                    <span className="faq-icon" aria-hidden="true">
                      <Plus size={18} />
                    </span>
                  </button>
                  <div id={panelId} className="faq-panel" aria-hidden={!isOpen}>
                    <div className="faq-panel__inner">
                      <p>{item.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer id="contato" className="footer">
        <div className="container">
          <strong style={{ letterSpacing: '0.14em', fontSize: '1rem' }}>{settings.store_name}</strong>
          <p style={{ margin: '8px 0 0', display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
            <MapPin size={14} color="var(--brand-300)" />
            <span>BM | Moda Masculina · Tocantinópolis - TO · Enviamos para todo o Brasil</span>
          </p>

          <div className="footer__links">
            <a
              href="https://www.instagram.com/use_bm.__/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram @use_bm.__
            </a>
            <a href={settings.whatsapp_url} target="_blank" rel="noopener noreferrer">
              WhatsApp oficial
            </a>
          </div>

          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--paper-subtle)' }}>
            USE BM · Todos os direitos reservados
          </p>
        </div>
      </footer>
    </>
  );
}
