import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';

const API_KEY_STORAGE = 'ecom_api_key';

export default function AdminPage() {
  const { token } = useAuth();
  const { showToast } = useToast();

  const [apiKey, setApiKey] = useState(localStorage.getItem(API_KEY_STORAGE) || 'hackathon-api-key');
  const [categories, setCategories] = useState([]);
  const [stockHistory, setStockHistory] = useState([]);

  const [categoryForm, setCategoryForm] = useState({ name: '', description: '', logo: '' });
  const [productForm, setProductForm] = useState({
    title: '',
    description: '',
    imageUrl: '',
    categoryId: '',
    cost: '0',
    taxPercent: '5',
    stock: '0'
  });
  const [stockForm, setStockForm] = useState({ productId: '', newStockQuantity: '0', reason: 'MANUAL_UPDATE' });

  useEffect(() => {
    localStorage.setItem(API_KEY_STORAGE, apiKey);
  }, [apiKey]);

  async function loadCategories() {
    const data = await api('/api/categories');
    setCategories(data.categories || []);
  }

  async function loadStockHistory() {
    try {
      const data = await api('/api/stock-history', { token });
      setStockHistory(data.history || []);
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  useEffect(() => {
    loadCategories();
    loadStockHistory();
  }, []);

  async function createCategory(event) {
    event.preventDefault();
    try {
      await api('/api/categories', {
        method: 'POST',
        token,
        apiKey,
        body: categoryForm
      });
      showToast('Category created', 'success');
      setCategoryForm({ name: '', description: '', logo: '' });
      await loadCategories();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  async function createProduct(event) {
    event.preventDefault();
    try {
      await api('/api/products', {
        method: 'POST',
        token,
        apiKey,
        body: {
          ...productForm,
          cost: Number(productForm.cost),
          taxPercent: Number(productForm.taxPercent),
          stock: Number(productForm.stock)
        }
      });
      showToast('Product created', 'success');
      setProductForm({
        title: '',
        description: '',
        imageUrl: '',
        categoryId: '',
        cost: '0',
        taxPercent: '5',
        stock: '0'
      });
      await loadStockHistory();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  async function updateStock(event) {
    event.preventDefault();
    try {
      await api(`/api/products/${stockForm.productId}/stock`, {
        method: 'PUT',
        token,
        apiKey,
        body: {
          newStockQuantity: Number(stockForm.newStockQuantity),
          reason: stockForm.reason
        }
      });
      showToast('Stock updated', 'success');
      setStockForm({ productId: '', newStockQuantity: '0', reason: 'MANUAL_UPDATE' });
      await loadStockHistory();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  function updateForm(setter, key, value) {
    setter((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="admin-grid">
      <section className="panel-like">
        <h2>Admin Inventory</h2>
        <label>
          API Key
          <input value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
        </label>
      </section>

      <section className="panel-like">
        <h3>Create Category</h3>
        <form className="admin-form" onSubmit={createCategory}>
          <label>
            Name
            <input
              value={categoryForm.name}
              onChange={(e) => updateForm(setCategoryForm, 'name', e.target.value)}
              required
            />
          </label>
          <label>
            Description
            <input
              value={categoryForm.description}
              onChange={(e) => updateForm(setCategoryForm, 'description', e.target.value)}
            />
          </label>
          <label>
            Logo URL
            <input value={categoryForm.logo} onChange={(e) => updateForm(setCategoryForm, 'logo', e.target.value)} />
          </label>
          <button className="btn secondary" type="submit">
            Create Category
          </button>
        </form>
      </section>

      <section className="panel-like">
        <h3>Create Product</h3>
        <form className="admin-form" onSubmit={createProduct}>
          <label>
            Title
            <input value={productForm.title} onChange={(e) => updateForm(setProductForm, 'title', e.target.value)} required />
          </label>
          <label>
            Description
            <input
              value={productForm.description}
              onChange={(e) => updateForm(setProductForm, 'description', e.target.value)}
              required
            />
          </label>
          <label>
            Image URL
            <input value={productForm.imageUrl} onChange={(e) => updateForm(setProductForm, 'imageUrl', e.target.value)} required />
          </label>
          <label>
            Category
            <select
              value={productForm.categoryId}
              onChange={(e) => updateForm(setProductForm, 'categoryId', e.target.value)}
              required
            >
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Cost
            <input
              type="number"
              step="0.01"
              value={productForm.cost}
              onChange={(e) => updateForm(setProductForm, 'cost', e.target.value)}
              required
            />
          </label>
          <label>
            Tax Percent
            <input
              type="number"
              step="0.01"
              value={productForm.taxPercent}
              onChange={(e) => updateForm(setProductForm, 'taxPercent', e.target.value)}
              required
            />
          </label>
          <label>
            Initial Stock
            <input
              type="number"
              value={productForm.stock}
              onChange={(e) => updateForm(setProductForm, 'stock', e.target.value)}
              required
            />
          </label>
          <button className="btn secondary" type="submit">
            Create Product
          </button>
        </form>
      </section>

      <section className="panel-like">
        <h3>Update Stock</h3>
        <form className="admin-form" onSubmit={updateStock}>
          <label>
            Product ID
            <input
              value={stockForm.productId}
              onChange={(e) => updateForm(setStockForm, 'productId', e.target.value)}
              required
            />
          </label>
          <label>
            New Stock Quantity
            <input
              type="number"
              value={stockForm.newStockQuantity}
              onChange={(e) => updateForm(setStockForm, 'newStockQuantity', e.target.value)}
              required
            />
          </label>
          <label>
            Reason
            <input value={stockForm.reason} onChange={(e) => updateForm(setStockForm, 'reason', e.target.value)} required />
          </label>
          <button className="btn secondary" type="submit">
            Update Stock
          </button>
        </form>
      </section>

      <section className="panel-like full-width">
        <h3>Stock History Ledger</h3>
        <div className="list-block">
          {stockHistory.length === 0 ? <p className="small">No stock history yet.</p> : null}
          {stockHistory.slice(0, 20).map((entry) => (
            <div key={entry.id} className="item-row">
              <div className="product-meta">
                <strong>Product: {entry.productId}</strong>
                <span>{new Date(entry.changedAt).toLocaleString()}</span>
              </div>
              <p className="small">Before: {entry.before} | After: {entry.after} | Delta: {entry.delta}</p>
              <p className="small">Reason: {entry.reason}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
