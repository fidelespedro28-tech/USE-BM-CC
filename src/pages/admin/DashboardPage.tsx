import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { getPeriodRange, mapDbError, type PeriodPreset } from '../../lib/adminHelpers';
import { formatCurrency } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import type { DashboardMetrics } from '../../types/catalog';

const EMPTY_METRICS: DashboardMetrics = {
  confirmed_sales_count: 0,
  revenue: 0,
  manual_inflows: 0,
  expenses: 0,
  cogs: 0,
  gross_profit: 0,
  net_profit: 0,
  units_sold: 0,
  available_products_count: 0,
  available_units_count: 0,
  inventory_retail_value: 0,
  inventory_cost_value: 0,
  pending_inquiries_count: 0,
};

export function DashboardPage() {
  const [preset, setPreset] = useState<PeriodPreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [metrics, setMetrics] = useState<DashboardMetrics>(EMPTY_METRICS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMetrics = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    const { startIso, endIso } = getPeriodRange(preset, customStart, customEnd);
    const { data, error: rpcError } = await supabase.rpc('get_admin_dashboard', {
      p_start: startIso,
      p_end: endIso,
    });
    if (rpcError || !data) {
      setError(mapDbError(rpcError, 'Não foi possível carregar as métricas do painel.'));
      setLoading(false);
      return;
    }
    setMetrics(data);
    setLoading(false);
  }, [preset, customStart, customEnd]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  return (
    <AdminLayout
      title="Visão Geral"
      subtitle="Indicadores reais calculados no Supabase para o período selecionado."
      actions={
        <Link to="/admin/produtos/novo" className="btn-brand" style={{ minHeight: 40, padding: '0 18px' }}>
          Novo produto
        </Link>
      }
    >
      <div className="adm-panel adm-filter-bar">
        <div className="category-rail" role="tablist" aria-label="Período">
          {(
            [
              ['hoje', 'Hoje'],
              ['7d', '7 dias'],
              ['30d', '30 dias'],
              ['mes_atual', 'Mês atual'],
              ['mes_anterior', 'Mês anterior'],
              ['personalizado', 'Personalizado'],
            ] as [PeriodPreset, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`category-tab ${preset === id ? 'category-tab--active' : ''}`}
              onClick={() => setPreset(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {preset === 'personalizado' && (
          <div className="adm-date-range">
            <label>
              <span>Início</span>
              <input
                type="date"
                className="field-input"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
              />
            </label>
            <label>
              <span>Fim</span>
              <input
                type="date"
                className="field-input"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </label>
          </div>
        )}
      </div>

      {error && (
        <div className="adm-alert adm-alert--err" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="adm-panel">Carregando indicadores...</div>
      ) : (
        <>
          <div className="adm-kpi-grid">
            <article className="adm-kpi">
              <span>Vendas confirmadas</span>
              <strong>{metrics.confirmed_sales_count}</strong>
              <small>{metrics.units_sold} peças vendidas no período</small>
            </article>
            <article className="adm-kpi">
              <span>Faturamento</span>
              <strong className="adm-gold">{formatCurrency(Number(metrics.revenue))}</strong>
              <small>Soma das vendas confirmadas</small>
            </article>
            <article className="adm-kpi">
              <span>Entradas extras</span>
              <strong>{formatCurrency(Number(metrics.manual_inflows))}</strong>
              <small>Lançamentos manuais de entrada</small>
            </article>
            <article className="adm-kpi">
              <span>Despesas</span>
              <strong>{formatCurrency(Number(metrics.expenses))}</strong>
              <small>Fornecedores, frete, marketing e taxas</small>
            </article>
            <article className="adm-kpi">
              <span>Custo das mercadorias (CMV)</span>
              <strong>{formatCurrency(Number(metrics.cogs))}</strong>
              <small>Custo unitário das peças vendidas</small>
            </article>
            <article className="adm-kpi">
              <span>Lucro líquido</span>
              <strong className="adm-gold">{formatCurrency(Number(metrics.net_profit))}</strong>
              <small>Lucro bruto: {formatCurrency(Number(metrics.gross_profit))}</small>
            </article>
          </div>

          <div className="adm-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            <article className="adm-kpi">
              <span>Produtos disponíveis</span>
              <strong>{metrics.available_products_count}</strong>
              <small>{metrics.available_units_count} unidades totais em estoque</small>
            </article>
            <article className="adm-kpi">
              <span>Valor de estoque (venda)</span>
              <strong>{formatCurrency(Number(metrics.inventory_retail_value))}</strong>
              <small>Custo em estoque: {formatCurrency(Number(metrics.inventory_cost_value))}</small>
            </article>
            <article className="adm-kpi">
              <span>Consultas aguardando</span>
              <strong>{metrics.pending_inquiries_count}</strong>
              <small>
                <Link to="/admin/vendas" style={{ color: 'var(--brand-300)', textDecoration: 'underline' }}>
                  Abrir consultas e vendas
                </Link>
              </small>
            </article>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
