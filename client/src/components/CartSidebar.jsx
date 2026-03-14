import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';

export default function CartSidebar() {
  const { items, removeItem, clearCart, computeLineTotal, grandTotal } = useCart();
  const { token, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  async function placeOrder() {
    if (!isAuthenticated) {
      showToast('Please login to place order', 'error');
      navigate('/login');
      return;
    }
    if (items.length === 0) {
      showToast('Cart is empty', 'error');
      return;
    }

    try {
      await api('/api/orders', {
        method: 'POST',
        token,
        body: {
          items: items.map((line) => ({
            productId: line.productId,
            quantity: line.quantity,
            addOns: line.addOns,
            combo: line.combo
          }))
        }
      });
      clearCart();
      showToast('Order placed successfully', 'success');
      navigate('/orders');
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  return (
    <aside className="panel side-panel cart-shell">
      <div className="panel-title-row">
        <h3>Your Cart</h3>
        <span className="cart-count">{items.length} items</span>
      </div>

      <div className="list-block">
        {items.length === 0 ? <p className="small">Your cart is empty. Add products to continue.</p> : null}
        {items.map((line, idx) => (
          <div key={`${line.productId}-${idx}`} className="item-row">
            <strong>{line.title}</strong>
            <p className="small">Qty: {line.quantity}</p>
            {line.addOns?.length ? (
              <p className="small">Add-ons: {line.addOns.map((x) => x.name).join(', ')}</p>
            ) : null}
            {line.combo?.name ? <p className="small">Combo: {line.combo.name}</p> : null}
            <div className="product-meta">
              <span>${computeLineTotal(line).toFixed(2)}</span>
              <button className="btn ghost" type="button" onClick={() => removeItem(idx)}>
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="checkout-box">
        <div className="total-row">
          <span>Grand Total</span>
          <strong>${grandTotal.toFixed(2)}</strong>
        </div>
        <div className="sidebar-actions">
          <button className="btn" type="button" onClick={placeOrder}>
            Checkout
          </button>
          <button className="btn ghost" type="button" onClick={clearCart}>
            Clear Cart
          </button>
        </div>
        <p className="small">Fast checkout with saved order history and reorder support.</p>
      </div>
    </aside>
  );
}
