import { useEffect, useMemo, useRef, useState } from 'react';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';
import CustomizeModal from '../components/CustomizeModal';
import ProductCard from '../components/ProductCard';

export default function CatalogPage() {
  const { addItem } = useCart();
  const { showToast } = useToast();

  const [categories, setCategories] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [activeProduct, setActiveProduct] = useState(null);
  const requestSeqRef = useRef(0);

  const breadcrumb = useMemo(() => {
    const parts = ['Home'];
    if (selectedCategoryId) {
      const cat = categories.find((c) => c.id === selectedCategoryId);
      if (cat) {
        parts.push(cat.name);
      }
    }
    if (search.trim()) {
      parts.push(`Search: ${search.trim()}`);
    }
    return parts.join(' / ');
  }, [selectedCategoryId, categories, search]);

  async function loadCategories() {
    const data = await api('/api/categories');
    setCategories(data.categories || []);
  }

  async function loadProducts({ reset = true, forcedPage } = {}) {
    const nextPage = reset ? 1 : forcedPage || page;
    const requestId = requestSeqRef.current + 1;
    requestSeqRef.current = requestId;
    setLoading(true);

    try {
      const query = new URLSearchParams({
        page: String(nextPage),
        pageSize: '8'
      });

      let endpoint;
      if (search.trim()) {
        query.set('q', search.trim());
        endpoint = `/api/products/search?${query.toString()}`;
      } else if (selectedCategoryId) {
        endpoint = `/api/categories/${selectedCategoryId}/products?${query.toString()}`;
      } else {
        endpoint = `/api/products?${query.toString()}`;
      }

      const data = await api(endpoint);
      const incoming = data.items || [];
      if (requestSeqRef.current !== requestId) {
        return;
      }
      setProducts((prev) => (reset ? incoming : [...prev, ...incoming]));
      setPage(nextPage);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (error) {
      if (requestSeqRef.current !== requestId) {
        return;
      }
      showToast(error.message, 'error');
    } finally {
      if (requestSeqRef.current === requestId) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadProducts({ reset: true });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [selectedCategoryId, search]);

  function onAddProduct(product) {
    if ((product.addOns || []).length || (product.comboOptions || []).length) {
      setActiveProduct(product);
      return;
    }

    addItem(product, {});
    showToast('Item added to cart', 'success');
  }

  function confirmCustomization(selection) {
    addItem(activeProduct, selection);
    setActiveProduct(null);
    showToast('Customized item added to cart', 'success');
  }

  return (
    <>
      <div className="store-hero">
        <div>
          <p className="hero-kicker">Today&apos;s Picks</p>
          <h2>Discover Fast-Moving Products</h2>
          <p className="hero-sub">
            Explore category-based listings, combo-ready items, and quick add-ons for a checkout-first shopping
            experience.
          </p>
        </div>
        <div className="hero-stats">
          <div>
            <strong>{categories.length}</strong>
            <span>Categories</span>
          </div>
          <div>
            <strong>{products.length}</strong>
            <span>Visible Items</span>
          </div>
          <div>
            <strong>{totalPages}</strong>
            <span>Pages</span>
          </div>
        </div>
      </div>

      <div className="catalog-head">
        <h3 className="section-title">Product Catalog</h3>
        <p className="small">{breadcrumb}</p>
      </div>

      <div className="toolbar ecommerce-toolbar">
        <div className="search-wrap">
          <span aria-hidden="true">Search</span>
          <input
            type="search"
            placeholder="Try fuzzy search: clasik burgar"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="chips">
          <button
            type="button"
            className={`chip ${selectedCategoryId ? '' : 'active'}`}
            onClick={() => setSelectedCategoryId('')}
          >
            All
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`chip ${selectedCategoryId === category.id ? 'active' : ''}`}
              onClick={() => setSelectedCategoryId(category.id)}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      <div className="products-grid">
        {!loading && products.length === 0 ? <p className="small">No products found.</p> : null}
        {products.map((product) => (
          <ProductCard key={product.id} product={product} onAdd={onAddProduct} />
        ))}
      </div>

      <div className="row-center">
        {loading ? <p className="small">Loading products...</p> : null}
        {!loading && page < totalPages ? (
          <button
            className="btn secondary"
            type="button"
            onClick={() => loadProducts({ reset: false, forcedPage: page + 1 })}
          >
            Load More
          </button>
        ) : null}
      </div>

      <CustomizeModal
        product={activeProduct}
        onClose={() => setActiveProduct(null)}
        onConfirm={confirmCustomization}
      />
    </>
  );
}
