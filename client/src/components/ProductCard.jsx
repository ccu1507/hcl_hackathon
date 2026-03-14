function stockLabel(stock) {
  if (stock <= 0) {
    return { text: 'Out of stock', tone: 'danger' };
  }
  if (stock < 10) {
    return { text: `Low stock (${stock})`, tone: 'warn' };
  }
  return { text: `In stock (${stock})`, tone: 'ok' };
}

export default function ProductCard({ product, onAdd }) {
  const hasOptions = (product.addOns || []).length > 0 || (product.comboOptions || []).length > 0;
  const stock = stockLabel(Number(product.stock || 0));

  return (
    <article className="product-card">
      <div className="product-media">
        <img
          loading="lazy"
          src={product.imageUrl || 'https://via.placeholder.com/400x300?text=No+Image'}
          alt={product.title}
        />
        <span className={`stock-badge ${stock.tone}`}>{stock.text}</span>
        {hasOptions ? <span className="option-badge">Combo/Add-ons</span> : null}
      </div>

      <div className="product-content">
        <div className="product-meta-top">
          <span className="category-pill">{product.categoryName || 'General'}</span>
          <span className="tax-pill">Tax {product.taxPercent}%</span>
        </div>
        <h4>{product.title}</h4>
        <p className="small clamp-2">{product.description || 'No description'}</p>

        <div className="price-row">
          <strong className="price">${Number(product.cost || 0).toFixed(2)}</strong>
          <button className="btn secondary" type="button" onClick={() => onAdd(product)} disabled={Number(product.stock || 0) <= 0}>
            {hasOptions ? 'Customize' : 'Add To Cart'}
          </button>
        </div>
      </div>
    </article>
  );
}
