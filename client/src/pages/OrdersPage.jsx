import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';

export default function OrdersPage() {
  const { token } = useAuth();
  const { addItem } = useCart();
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await api('/api/orders/history', { token });
      setOrders(data.orders || []);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function reorder(orderId) {
    try {
      await api(`/api/orders/${orderId}/reorder`, {
        method: 'POST',
        token
      });
      showToast('Reorder placed', 'success');
      await load();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  function addPastItemsToCart(order) {
    for (const line of order.items || []) {
      addItem(
        {
          id: line.productId,
          title: line.title,
          cost: Number(line.unitCost || 0)
        },
        {
          addOns: line.addOns || [],
          combo: line.combo || null,
          quantity: Number(line.quantity || 1)
        }
      );
    }
    showToast('Past order items added to cart', 'success');
  }

  return (
    <div>
      <div className="catalog-head">
        <h2>Order History</h2>
        <p>Past purchases and quick reorder</p>
      </div>

      {loading ? <p className="small">Loading...</p> : null}
      <div className="list-block">
        {!loading && orders.length === 0 ? <p className="small">No orders yet.</p> : null}
        {orders.map((order) => (
          <article key={order.id} className="item-row">
            <div className="product-meta">
              <strong>Order #{order.id.slice(0, 8)}</strong>
              <span>{new Date(order.createdAt).toLocaleString()}</span>
            </div>
            <p className="small">Items: {order.items.length}</p>
            <p className="small">Total: ${Number(order.grandTotal).toFixed(2)}</p>
            <div className="row-end">
              <button className="btn ghost" type="button" onClick={() => addPastItemsToCart(order)}>
                Add Items To Cart
              </button>
              <button className="btn secondary" type="button" onClick={() => reorder(order.id)}>
                Reorder
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
