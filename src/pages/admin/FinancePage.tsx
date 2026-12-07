import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { getPeriodRange, mapDbError, type PeriodPreset } from '../../lib/adminHelpers';
import { formatCurrency } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import type { DashboardMetrics, FinancialCategory, FinancialTransaction } from '../../types/catalog';

const EXPENSE_CATEGORIES: { value: FinancialCategory; label: string }[] = [
  { value: 'fornecedores', label: 'Fornecedores' },
  { value: 'frete', label: 'Frete' },
  { value: 'embalagem', label: 'Embalagem' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'taxas', label: 'Taxas' },
  { value: 'outros', label: 'Outros' },
];

export function FinancePage() {
  const [preset, setPreset] = useState<PeriodPreset>('30d');
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [kind, setKind] = useState<'despesa' | 'entrada'>('despesa');
  const [category, setCategory] = useState<FinancialCategory>('fornecedores');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');

  const loadFinance = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const { startIso, endIso } = getPeriodRange(preset, '', '');
    try {
      const [dashRes, txRes] = await Promise.all([
        supabase.rpc('get_admin_dashboard', { p_start: startIso, p_end: endIso }),
        supabase
          .from('financial_transactions')
          .select('*')
          .gte('occurred_at', startIso)
          .lte('occurred_at', endIso)
          .order('occurred_at', { ascending: false }),
      ]);

      if (dashRes.error) throw dashRes.error;
      if (txRes.error) throw txRes.error;
      setMetrics(dashRes.data);
      setTransactions(
        (txRes.data ?? []).map((t) => ({
          ...t,
          amount: Number(t.amount),
        }))
      );
    } catch {
      setFeedback({ type: 'err', text: 'Erro ao carregar dados financeiros.' });
    } finally {
      setLoading(false);
    }
  }, [preset]);

  useEffect(() => {
    void loadFinance();
  }, [loadFinance]);

  const handleAddTransaction = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const val = Number(amount);
    if (!description.trim() || Number.isNaN(val) || val <= 0) {
      setFeedback({ type: 'err', text: 'Informe descrição e valor maior que zero.' });
      return;
    }

    const { error } = await supabase.from('financial_transactions').insert({
      kind,
      category: kind === 'despesa' ? category : 'outros',
      description: description.trim(),
      amount: val,
      occurred_at: new Date().toISOString(),
    });

    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao lançar movimentação financeira.') });
      return;
    }

    setDescription('');
    setAmount('');
    setFeedback({ type: 'ok', text: 'Lançamento financeiro registrado.' });
    void loadFinance();
  };

  const handleDeleteManualTx = async (tx: FinancialTransaction) => {
    if (!supabase || tx.sale_id) return;
    if (!window.confirm(`Remover lançamento "${tx.description}"?`)) return;
    const { error } = await supabase.from('financial_transactions').delete().eq('id', tx.id);
    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao excluir lançamento.') });
      return;
    }
    setFeedback({ type: 'ok', text: 'Lançamento removido.' });
    void loadFinance();
  };

  return (
    <AdminLayout
      title="Financeiro"
      subtitle="Faturamento, entradas extras, despesas operacionais, CMV e lucro líquido calculados no banco."
    >
      {feedback && (
        <div className={`adm-alert ${feedback.type === 'ok' ? 'adm-alert--ok' : 'adm-alert--err'}`} role="status">
          {feedback.text}
        </div>
      )}

      <div className="category-rail" style={{ justifyContent: 'flex-start' }}>
        {(
          [
            ['hoje', 'Hoje'],
            ['7d', '7 dias'],
            ['30d', '30 dias'],
            ['mes_atual', 'Mês atual'],
            ['mes_anterior', 'Mês anterior'],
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

      {metrics && (
        <div className="adm-kpi-grid">
          <article className="adm-kpi">
            <span>Faturamento (vendas)</span>
            <strong className="adm-gold">{formatCurrency(Number(metrics.revenue))}</strong>
          </article>
          <article className="adm-kpi">
            <span>Entradas manuais</span>
            <strong>{formatCurrency(Number(metrics.manual_inflows))}</strong>
          </article>
          <article className="adm-kpi">
            <span>Despesas</span>
            <strong>{formatCurrency(Number(metrics.expenses))}</strong>
          </article>
          <article className="adm-kpi">
            <span>Custo das mercadorias</span>
            <strong>{formatCurrency(Number(metrics.cogs))}</strong>
          </article>
          <article className="adm-kpi">
            <span>Lucro líquido</span>
            <strong className="adm-gold">{formatCurrency(Number(metrics.net_profit))}</strong>
          </article>
        </div>
      )}

      <form onSubmit={handleAddTransaction} className="adm-panel" style={{ display: 'grid', gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Novo lançamento manual</h2>
        <div className="admin-form-grid">
          <div className="field-group">
            <label htmlFor="fin-kind">Tipo</label>
            <select
              id="fin-kind"
              className="field-input"
              value={kind}
              onChange={(e) => setKind(e.target.value as 'despesa' | 'entrada')}
            >
              <option value="despesa">Despesa</option>
              <option value="entrada">Entrada extra</option>
            </select>
          </div>

          {kind === 'despesa' && (
            <div className="field-group">
              <label htmlFor="fin-cat">Categoria</label>
              <select
                id="fin-cat"
                className="field-input"
                value={category}
                onChange={(e) => setCategory(e.target.value as FinancialCategory)}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="field-group">
            <label htmlFor="fin-desc">Descrição *</label>
            <input
              id="fin-desc"
              className="field-input"
              required
              placeholder="Ex.: Compra fornecedor, embalagem, anúncio"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="fin-val">Valor (R$) *</label>
            <input
              id="fin-val"
              type="number"
              step="0.01"
              min="0.01"
              required
              className="field-input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        </div>

        <div>
          <button type="submit" className="btn-brand">
            Registrar lançamento
          </button>
        </div>
      </form>

      <div className="adm-panel" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Histórico do período</h2>
        {loading ? (
          <p style={{ color: 'var(--paper-muted)' }}>Carregando histórico...</p>
        ) : transactions.length === 0 ? (
          <p style={{ color: 'var(--paper-subtle)', margin: 0 }}>Nenhuma transação registrada neste período.</p>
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
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td data-label="Data">{new Date(tx.occurred_at).toLocaleString('pt-BR')}</td>
                    <td data-label="Tipo">{tx.kind}</td>
                    <td data-label="Categoria">{tx.category}</td>
                    <td data-label="Descrição">{tx.description}</td>
                    <td data-label="Valor">
                      <strong style={{ color: tx.kind === 'entrada' ? 'var(--brand-300)' : 'var(--paper)' }}>
                        {formatCurrency(tx.amount)}
                      </strong>
                    </td>
                    <td data-label="Ação">
                      {!tx.sale_id ? (
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ minHeight: 34, padding: '0 10px' }}
                          onClick={() => void handleDeleteManualTx(tx)}
                          aria-label="Remover lançamento"
                        >
                          <Trash2 size={14} />
                        </button>
                      ) : (
                        <span style={{ fontSize: '0.78rem', color: 'var(--paper-subtle)' }}>Vinculado à venda</span>
                      )}
                    </td>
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
