import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { mapDbError } from '../../lib/adminHelpers';
import { formatCep } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import type { StoreSettings } from '../../types/catalog';

export function SettingsPage() {
  const [settings, setSettings] = useState<StoreSettings>({
    id: 1,
    store_name: 'USE BM',
    whatsapp_url: 'https://wa.me/message/LNL7WWL6C3G3I1',
    whatsapp_number: '',
    origin_cep: '',
    shipping_provider: 'melhor_envio',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadSettings = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const { data, error } = await supabase.from('store_settings').select('*').eq('id', 1).maybeSingle();
    if (error) {
      setFeedback({ type: 'err', text: 'Não foi possível carregar as configurações.' });
    } else if (data) {
      setSettings(data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const cleanCep = settings.origin_cep.replace(/\D/g, '');
    const cleanWa = settings.whatsapp_number.replace(/\D/g, '');
    if (cleanCep && cleanCep.length !== 8) {
      setFeedback({ type: 'err', text: 'O CEP de origem deve ter exatamente 8 dígitos.' });
      return;
    }
    if (cleanWa && (cleanWa.length < 10 || cleanWa.length > 15)) {
      setFeedback({ type: 'err', text: 'O número do WhatsApp deve ter DDI + DDD + número (10 a 15 dígitos).' });
      return;
    }

    setSaving(true);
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
    setSaving(false);

    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao salvar configurações.') });
      return;
    }

    setFeedback({ type: 'ok', text: 'Configurações da loja salvas.' });
  };

  return (
    <AdminLayout
      title="Configurações"
      subtitle="Dados oficiais da USE BM usados no catálogo público, WhatsApp e cálculo de frete."
    >
      {feedback && (
        <div className={`adm-alert ${feedback.type === 'ok' ? 'adm-alert--ok' : 'adm-alert--err'}`} role="status">
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="adm-panel">Carregando configurações...</div>
      ) : (
        <form onSubmit={handleSubmit} className="adm-panel" style={{ display: 'grid', gap: 16 }}>
          <div className="admin-form-grid">
            <div className="field-group">
              <label htmlFor="cfg-name">Nome da loja</label>
              <input
                id="cfg-name"
                className="field-input"
                value={settings.store_name}
                onChange={(e) => setSettings({ ...settings, store_name: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label htmlFor="cfg-wa-url">Link oficial do WhatsApp</label>
              <input
                id="cfg-wa-url"
                className="field-input"
                value={settings.whatsapp_url}
                onChange={(e) => setSettings({ ...settings, whatsapp_url: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label htmlFor="cfg-wa-num">Número direto internacional (opcional)</label>
              <input
                id="cfg-wa-num"
                placeholder="5563999999999"
                className="field-input"
                value={settings.whatsapp_number}
                onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label htmlFor="cfg-cep">CEP de origem (Tocantinópolis - TO)</label>
              <input
                id="cfg-cep"
                placeholder="77900-000"
                className="field-input"
                value={formatCep(settings.origin_cep)}
                onChange={(e) => setSettings({ ...settings, origin_cep: e.target.value })}
              />
            </div>
          </div>

          <div className="adm-row-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
            <strong>Requisitos para cotação automática de frete no catálogo:</strong>
            <span style={{ fontSize: '0.86rem', color: 'var(--paper-muted)' }}>
              1) CEP de origem preenchido acima ({settings.origin_cep.replace(/\D/g, '').length === 8 ? 'Configurado' : 'Pendente'});
            </span>
            <span style={{ fontSize: '0.86rem', color: 'var(--paper-muted)' }}>
              2) Peso e dimensões cadastrados nos produtos ativos;
            </span>
            <span style={{ fontSize: '0.86rem', color: 'var(--paper-muted)' }}>
              3) Secret <code>MELHOR_ENVIO_TOKEN</code> cadastrada no painel de Edge Functions do Supabase (nunca no frontend).
            </span>
          </div>

          <div>
            <button type="submit" className="btn-brand" disabled={saving}>
              <Save size={16} />
              <span>{saving ? 'Salvando...' : 'Salvar configurações'}</span>
            </button>
          </div>
        </form>
      )}
    </AdminLayout>
  );
}
