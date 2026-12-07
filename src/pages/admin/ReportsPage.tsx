import { useCallback, useEffect, useState } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { getPeriodRange, type PeriodPreset } from '../../lib/adminHelpers';
import { formatCurrency } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import type { FinancialTransaction, Sale, StockMovement } from '../../types/catalog';

export function ReportsPage() {
  const [preset, setPreset] = useState<PeriodPreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [sales, setSales] = useState<Sale[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    const { startIso, endIso } = getPeriodRange(preset, customStart, customEnd);
    try {
      const [saleRes, movRes, txRes] = await Promise.all([
        supabase
          .from('sales')
          .select('*')
          .gte('confirmed_at', startIso)
          .lte('confirmed_at', endIso)
          .order('confirmed_at', { ascending: false }),
        supabase
          .from('stock_movements')
          .select('*')
          .gte('created_at', startIso)
          .lte('created_at', endIso)
          .order('created_at', { ascending: false }),
        supabase
          .from('financial_transactions')
          .select('*')
          .gte('occurred_at', startIso)
          .lte('occurred_at', endIso)
          .order('occurred_at', { ascending: false }),
      ]);

      if (saleRes.error) throw saleRes.error;
      if (movRes.error) throw movRes.error;
      if (txRes.error) throw txRes.error;

      setSales(
        (saleRes.data ?? []).map((s) => ({
          ...s,
          subtotal: Number(s.subtotal),
          shipping_amount: Number(s.shipping_amount),
          discount_amount: Number(s.discount_amount),
          total_amount: Number(s.total_amount),
          total_cost: Number(s.total_cost),
        }))
      );
      setMovements(movRes.data ?? []);
      setTransactions((txRes.data ?? []).map((t) => ({ ...t, amount: Number(t.amount) })));
    } catch {
      setError('Erro ao carregar relatórios.');
    } finally {
      setLoading(false);
    }
  }, [preset, customStart, customEnd]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const confirmedSales = sales.filter((s) => s.status === 'confirmada');
  const totalSalesRevenue = confirmedSales.reduce((acc, s) => acc + s.total_amount, 0);
  const totalSalesCost = confirmedSales.reduce((acc, s) => acc + s.total_cost, 0);

  return (
    <AdminLayout
      title="Relatórios"
      subtitle="Consolidado real de vendas, movimentações de estoque e transações financeiras por período."
    >
      <div className="adm-panel adm-filter-bar">
        <div className="category-rail">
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
              <input type="date" className="field-input" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
            </label>
            <label>
              <span>Fim</span>
              <input type="date" className="field-input" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
            </label>
          </div>
        )}
      </div>

      {error && <div className="adm-alert adm-alert--err">{error}</div>}

      {loading ? (
        <div className="adm-panel">Gerando relatório...</div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="adm-panel" style={{ display: 'grid', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Vendas no período ({confirmedSales.length} confirmadas)</h2>
            {sales.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--paper-subtle)' }}>Nenhuma venda registrada neste período.</p>
            ) : (
              <>
                <p style={{ margin: 0, color: 'var(--paper-muted)' }}>
                  Faturamento confirmado: <strong style={{ color: 'var(--brand-300)' }}>{formatCurrency(totalSalesRevenue)}</strong> ·
                  Custo total: <strong>{formatCurrency(totalSalesCost)}</strong>
                </p>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Data</th>
                        <th>Status</th>
                        <th>Total</th>
                        <th>Custo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sales.map((s) => (
                        <tr key={s.id}>
                          <td data-label="ID">#{s.id.slice(0, 8)}</td>
                          <td data-label="Data">{new Date(s.confirmed_at).toLocaleString('pt-BR')}</td>
                          <td data-label="Status">{s.status}</td>
                          <td data-label="Total">{formatCurrency(s.total_amount)}</td>
                          <td data-label="Custo">{formatCurrency(s.total_cost)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          <div className="adm-panel" style={{ display: 'grid', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Movimentações de estoque ({movements.length})</h2>
            {movements.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--paper-subtle)' }}>Sem movimentações de estoque no período.</p>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Tipo</th>
                      <th>Delta</th>
                      <th>Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.map((m) => (
                      <tr key={m.id}>
                        <td data-label="Data">{new Date(m.created_at).toLocaleString('pt-BR')}</td>
                        <td data-label="Tipo">{m.movement_type}</td>
                        <td data-label="Delta">{m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}</td>
                        <td data-label="Motivo">{m.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="adm-panel" style={{ display: 'grid', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Transações financeiras ({transactions.length})</h2>
            {transactions.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--paper-subtle)' }}>Sem transações financeiras no período.</p>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Tipo</th>
                      <th>Categoria</th>
                      <th>Descrição</th>
                      <th>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((t) => (
                      <tr key={t.id}>
                        <td data-label="Data">{new Date(t.occurred_at).toLocaleString('pt-BR')}</td>
                        <td data-label="Tipo">{t.kind}</td>
                        <td data-label="Categoria">{t.category}</td>
                        <td data-label="Descrição">{t.description}</td>
                        <td data-label="Valor">{formatCurrency(t.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
