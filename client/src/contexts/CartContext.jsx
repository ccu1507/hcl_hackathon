import { createContext, useContext, useMemo, useState } from 'react';

const CartContext = createContext(null);

function computeLineTotal(line) {
  const addOnTotal = (line.addOns || []).reduce((sum, item) => sum + Number(item.price || 0), 0);
  const comboTotal = Number(line.combo?.extraPrice || 0);
  return (Number(line.unitCost || 0) + addOnTotal + comboTotal) * Number(line.quantity || 0);
}

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);

  function addItem(product, { addOns = [], combo = null, quantity = 1 } = {}) {
    setItems((prev) => [
      ...prev,
      {
        productId: product.id,
        title: product.title,
        quantity,
        unitCost: Number(product.cost || 0),
        addOns,
        combo
      }
    ]);
  }

  function removeItem(index) {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  function clearCart() {
    setItems([]);
  }

  const grandTotal = items.reduce((sum, line) => sum + computeLineTotal(line), 0);

  const value = useMemo(
    () => ({
      items,
      addItem,
      removeItem,
      clearCart,
      grandTotal,
      computeLineTotal
    }),
    [items, grandTotal]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used inside CartProvider');
  }
  return context;
}
