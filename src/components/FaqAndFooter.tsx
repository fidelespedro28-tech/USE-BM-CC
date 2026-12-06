import { Link } from 'react-router-dom';
import { MapPin, Truck } from 'lucide-react';
import type { StoreSettings } from '../types/catalog';

const FAQ_ITEMS = [
  {
    q: 'Como funciona o pedido pelo catálogo?',
    a: 'Você escolhe as peças, seleciona tamanho e cor disponíveis e envia o resumo para o WhatsApp oficial da USE BM. O atendimento confirma disponibilidade e combina o envio diretamente com você.',
  },
  {
    q: 'Vocês enviam para fora de Tocantinópolis?',
    a: 'Sim. A USE BM fica em Tocantinópolis - TO e envia para todo o Brasil.',
  },
  {
    q: 'O valor do frete já é calculado na hora?',
    a: 'Quando a cotação automática estiver configurada para as peças do seu pedido, o valor aparece antes de abrir o WhatsApp. Caso contrário, você envia o pedido normalmente e consulta o frete direto com a loja.',
  },
  {
    q: 'Adicionar ao pedido reserva a peça no estoque?',
    a: 'Não. A reserva e a confirmação da compra acontecem somente após o atendimento no WhatsApp.',
  },
];

export function FaqAndFooter({ settings }: { settings: StoreSettings }) {
  return (
    <>
      <section id="envio" className="section section--alt">
        <div className="container">
          <div className="section-head">
            <p className="section-head__eyebrow">Atendimento e Envio</p>
            <h2 className="section-head__title">Da loja direto para todo o Brasil</h2>
            <p className="section-head__desc">
              Atendimento direto pelo WhatsApp para tirar dúvidas de caimento, confirmar variações e fechar o envio.
            </p>
          </div>

          <div
            style={{
              width: 'min(100%, 760px)',
              margin: '0 auto',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 16,
            }}
          >
            <div className="state-surface" style={{ textAlign: 'left', padding: 24 }}>
              <MapPin size={20} color="var(--brand-300)" />
              <h3 style={{ marginTop: 12 }}>Tocantinópolis - TO</h3>
              <p style={{ margin: 0 }}>Loja física de moda masculina no varejo.</p>
            </div>

            <div className="state-surface" style={{ textAlign: 'left', padding: 24 }}>
              <Truck size={20} color="var(--brand-300)" />
              <h3 style={{ marginTop: 12 }}>Envio nacional</h3>
              <p style={{ margin: 0 }}>Enviamos para todo o Brasil com consulta de frete no pedido ou via WhatsApp.</p>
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
            {FAQ_ITEMS.map((item) => (
              <details key={item.q} className="faq-item">
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="container">
          <strong style={{ letterSpacing: '0.12em' }}>{settings.store_name}</strong>
          <p style={{ margin: '6px 0 0' }}>BM | Moda Masculina · Tocantinópolis - TO · Enviamos para todo o Brasil</p>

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
            <Link to="/admin">Painel administrativo</Link>
          </div>

          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--paper-subtle)' }}>
            USE BM · Todos os direitos reservados
          </p>
        </div>
      </footer>
    </>
  );
}
