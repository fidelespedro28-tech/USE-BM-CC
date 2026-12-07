import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { mapDbError, removeStorageImageByUrl } from '../../lib/adminHelpers';
import { formatCurrency, slugify } from '../../lib/format';
import { supabase } from '../../lib/supabase';
import type { Category, Product, ProductVariant } from '../../types/catalog';

export function ProductsPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [costsMap, setCostsMap] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [catName, setCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const [catRes, prodRes, varRes, costRes] = await Promise.all([
        supabase.from('categories').select('*').order('sort_order', { ascending: true }),
        supabase.from('products').select('*').order('created_at', { ascending: false }),
        supabase.from('product_variants').select('*').order('created_at', { ascending: true }),
        supabase.from('product_costs').select('product_id, cost_price'),
      ]);

      if (catRes.error) throw catRes.error;
      if (prodRes.error) throw prodRes.error;
      if (varRes.error) throw varRes.error;
      if (costRes.error) throw costRes.error;

      const varMap = new Map<string, ProductVariant[]>();
      for (const v of varRes.data ?? []) {
        const list = varMap.get(v.product_id) ?? [];
        list.push(v);
        varMap.set(v.product_id, list);
      }

      const cMap = new Map<string, number>();
      for (const c of costRes.data ?? []) {
        cMap.set(c.product_id, Number(c.cost_price));
      }

      setCategories(catRes.data ?? []);
      setCostsMap(cMap);
      setProducts(
        (prodRes.data ?? []).map((p) => ({
          ...p,
          price: Number(p.price),
          promo_price: p.promo_price !== null ? Number(p.promo_price) : null,
          cost_price: cMap.get(p.id) ?? 0,
          variants: varMap.get(p.id) ?? [],
        }))
      );
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível carregar produtos e categorias.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const categoryNameMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const okCat = catFilter === 'all' || p.category_id === catFilter;
      const q = search.trim().toLowerCase();
      const okSearch = !q || p.name.toLowerCase().includes(q);
      return okCat && okSearch;
    });
  }, [products, catFilter, search]);

  const handleToggleProduct = async (p: Product) => {
    if (!supabase) return;
    const { error } = await supabase.from('products').update({ active: !p.active }).eq('id', p.id);
    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao atualizar status do produto.') });
      return;
    }
    setFeedback({ type: 'ok', text: p.active ? 'Produto desativado do catálogo público.' : 'Produto ativado.' });
    void loadData();
  };

  const handleDeleteProduct = async (p: Product) => {
    if (!supabase) return;
    if (!window.confirm(`Excluir "${p.name}"? Se ele já possuir vendas, prefira apenas desativar.`)) return;
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao excluir produto.') });
      return;
    }
    if (p.image_url) void removeStorageImageByUrl(p.image_url);
    setFeedback({ type: 'ok', text: 'Produto excluído.' });
    void loadData();
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !catName.trim()) return;
    const { error } = await supabase.from('categories').insert({
      name: catName.trim(),
      slug: `${slugify(catName)}-${Date.now().toString(36).slice(-4)}`,
      sort_order: categories.length,
      active: true,
    });
    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao criar categoria.') });
      return;
    }
    setCatName('');
    setFeedback({ type: 'ok', text: 'Categoria criada.' });
    void loadData();
  };

  const handleSaveCategoryEdit = async (id: string) => {
    if (!supabase || !editingCatName.trim()) return;
    const { error } = await supabase
      .from('categories')
      .update({ name: editingCatName.trim(), slug: slugify(editingCatName) })
      .eq('id', id);
    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao editar categoria.') });
      return;
    }
    setEditingCatId(null);
    setFeedback({ type: 'ok', text: 'Categoria atualizada.' });
    void loadData();
  };

  const handleToggleCategory = async (c: Category) => {
    if (!supabase) return;
    const { error } = await supabase.from('categories').update({ active: !c.active }).eq('id', c.id);
    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao alterar categoria.') });
      return;
    }
    void loadData();
  };

  const handleDeleteCategory = async (c: Category) => {
    if (!supabase) return;
    if (!window.confirm(`Remover a categoria "${c.name}"?`)) return;
    const { error } = await supabase.from('categories').delete().eq('id', c.id);
    if (error) {
      setFeedback({ type: 'err', text: mapDbError(error, 'Erro ao remover categoria.') });
      return;
    }
    setFeedback({ type: 'ok', text: 'Categoria removida.' });
    void loadData();
  };

  return (
    <AdminLayout
      title="Produtos e Categorias"
      subtitle="Gerencie peças, preços promocionais, custos privados e variações."
      actions={
        <Link to="/admin/produtos/novo" className="btn-brand" style={{ minHeight: 42, padding: '0 18px' }}>
          <Plus size={16} />
          <span>Novo produto</span>
        </Link>
      }
    >
      {feedback && (
        <div className={`adm-alert ${feedback.type === 'ok' ? 'adm-alert--ok' : 'adm-alert--err'}`} role="status">
          {feedback.text}
        </div>
      )}

      {/* Filtros de Produtos */}
      <div className="adm-panel" style={{ display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          <label className="catalog-search" style={{ width: 'min(100%, 320px)' }}>
            <Search size={16} />
            <input
              type="search"
              placeholder="Buscar produto..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>

          <select
            className="field-input"
            style={{ width: 'min(100%, 240px)' }}
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            aria-label="Filtrar por categoria"
          >
            <option value="all">Todas as categorias ({products.length})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p style={{ color: 'var(--paper-muted)' }}>Carregando produtos...</p>
        ) : filteredProducts.length === 0 ? (
          <div className="adm-empty">
            <p>Nenhum produto cadastrado ou encontrado para esse filtro.</p>
            <Link to="/admin/produtos/novo" className="btn-brand" style={{ minHeight: 42 }}>
              Cadastrar primeira peça
            </Link>
          </div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Peça</th>
                  <th>Categoria</th>
                  <th>Preço</th>
                  <th>Custo</th>
                  <th>Estoque total</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => {
                  const totalStock = (p.variants ?? []).reduce((acc, v) => acc + v.stock, 0);
                  const cost = costsMap.get(p.id) ?? 0;
                  return (
                    <tr key={p.id}>
                      <td data-label="Peça">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {p.image_url ? (
                            <img
                              src={p.image_url}
                              alt={p.name}
                              width={40}
                              height={48}
                              style={{ borderRadius: 8, objectFit: 'cover' }}
                            />
                          ) : null}
                          <div>
                            <strong>{p.name}</strong>
                            <div style={{ fontSize: '0.78rem', color: 'var(--paper-subtle)' }}>
                              {(p.variants ?? []).length} variações
                            </div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Categoria">{(p.category_id && categoryNameMap.get(p.category_id)) || '—'}</td>
                      <td data-label="Preço">
                        <strong style={{ color: 'var(--brand-300)' }}>
                          {formatCurrency(p.promo_price ?? p.price)}
                        </strong>
                        {p.promo_price !== null && p.promo_price < p.price && (
                          <div style={{ fontSize: '0.76rem', color: 'var(--paper-subtle)', textDecoration: 'line-through' }}>
                            {formatCurrency(p.price)}
                          </div>
                        )}
                      </td>
                      <td data-label="Custo">{formatCurrency(cost)}</td>
                      <td data-label="Estoque">{totalStock} un.</td>
                      <td data-label="Status">
                        <span className={`adm-status ${p.active ? 'adm-status--ok' : 'adm-status--off'}`}>
                          {p.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td data-label="Ações">
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          <Link to={`/admin/produtos/${p.id}`} className="btn-ghost" style={{ minHeight: 34, padding: '0 12px' }}>
                            Editar
                          </Link>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ minHeight: 34, padding: '0 12px' }}
                            onClick={() => void handleToggleProduct(p)}
                          >
                            {p.active ? 'Desativar' : 'Ativar'}
                          </button>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ minHeight: 34, padding: '0 10px' }}
                            onClick={() => void handleDeleteProduct(p)}
                            aria-label={`Excluir ${p.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Categorias */}
      <div className="adm-panel" style={{ display: 'grid', gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Categorias</h2>
        <form onSubmit={handleCreateCategory} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <input
            className="field-input"
            style={{ flex: '1 1 240px' }}
            placeholder="Nova categoria (ex: Camisetas, Alfaiataria, Bonés)"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
          />
          <button type="submit" className="btn-brand" style={{ minHeight: 42 }}>
            Criar categoria
          </button>
        </form>

        {categories.length === 0 ? (
          <p style={{ color: 'var(--paper-subtle)', margin: 0 }}>Nenhuma categoria cadastrada.</p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {categories.map((c) => (
              <div key={c.id} className="adm-row-item">
                {editingCatId === c.id ? (
                  <div style={{ display: 'flex', gap: 8, flex: 1 }}>
                    <input
                      className="field-input"
                      value={editingCatName}
                      onChange={(e) => setEditingCatName(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn-brand"
                      style={{ minHeight: 38 }}
                      onClick={() => void handleSaveCategoryEdit(c.id)}
                    >
                      Salvar
                    </button>
                    <button type="button" className="btn-ghost" style={{ minHeight: 38 }} onClick={() => setEditingCatId(null)}>
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <strong>{c.name}</strong>{' '}
                      <span className={`adm-status ${c.active ? 'adm-status--ok' : 'adm-status--off'}`} style={{ marginLeft: 8 }}>
                        {c.active ? 'Ativa' : 'Inativa'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ minHeight: 34, padding: '0 10px' }}
                        onClick={() => {
                          setEditingCatId(c.id);
                          setEditingCatName(c.name);
                        }}
                        aria-label={`Renomear ${c.name}`}
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ minHeight: 34, padding: '0 12px' }}
                        onClick={() => void handleToggleCategory(c)}
                      >
                        {c.active ? 'Desativar' : 'Ativar'}
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ minHeight: 34, padding: '0 10px' }}
                        onClick={() => void handleDeleteCategory(c)}
                        aria-label={`Remover ${c.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
