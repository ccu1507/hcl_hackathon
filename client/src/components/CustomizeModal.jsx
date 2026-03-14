import { useEffect, useMemo, useState } from 'react';

export default function CustomizeModal({ product, onClose, onConfirm }) {
  const [selectedAddOns, setSelectedAddOns] = useState([]);
  const [comboIndex, setComboIndex] = useState('');

  useEffect(() => {
    setSelectedAddOns([]);
    setComboIndex('');
  }, [product?.id]);

  const addOns = product?.addOns || [];
  const combos = product?.comboOptions || [];

  const selectedCombo = useMemo(() => {
    if (comboIndex === '') {
      return null;
    }
    return combos[Number(comboIndex)] || null;
  }, [comboIndex, combos]);

  if (!product) {
    return null;
  }

  function toggleAddOn(index) {
    setSelectedAddOns((prev) => (prev.includes(index) ? prev.filter((x) => x !== index) : [...prev, index]));
  }

  function submit() {
    onConfirm({
      addOns: selectedAddOns.map((idx) => addOns[idx]),
      combo: selectedCombo
    });
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card">
        <h3>Customize {product.title}</h3>

        <div className="modal-block">
          <h4>Add-ons</h4>
          {addOns.length === 0 ? <p className="small">No add-ons available.</p> : null}
          {addOns.map((item, idx) => (
            <label key={item.name + idx} className="inline-option">
              <input
                type="checkbox"
                checked={selectedAddOns.includes(idx)}
                onChange={() => toggleAddOn(idx)}
              />
              <span>
                {item.name} (+${Number(item.price || 0).toFixed(2)})
              </span>
            </label>
          ))}
        </div>

        <div className="modal-block">
          <h4>Combo</h4>
          <label className="inline-option">
            <input
              type="radio"
              name="combo"
              checked={comboIndex === ''}
              onChange={() => setComboIndex('')}
            />
            <span>None</span>
          </label>
          {combos.map((item, idx) => (
            <label key={item.name + idx} className="inline-option">
              <input
                type="radio"
                name="combo"
                checked={comboIndex === String(idx)}
                onChange={() => setComboIndex(String(idx))}
              />
              <span>
                {item.name} (+${Number(item.extraPrice || 0).toFixed(2)})
              </span>
            </label>
          ))}
        </div>

        <div className="row-end">
          <button className="btn ghost" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn" type="button" onClick={submit}>
            Add To Cart
          </button>
        </div>
      </div>
    </div>
  );
}
