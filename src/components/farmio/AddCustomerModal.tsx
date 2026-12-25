import { UserPlus, X } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  MAX_CUSTOMER_NAME_LENGTH,
  validateNewCustomerName,
} from '../../utils/farmioShops';

interface AddCustomerModalProps {
  open: boolean;
  existingShops: readonly string[];
  onClose: () => void;
  onAddCustomer: (name: string) => { ok: true } | { ok: false; error: string };
}

export function AddCustomerModal({
  open,
  existingShops,
  onClose,
  onAddCustomer,
}: AddCustomerModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setError('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validateNewCustomerName(name, existingShops);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    const res = onAddCustomer(check.name);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#142319]/45 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-customer-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-white shadow-xl animate-sheet-up flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#BCCDBD] md:hidden"
          aria-hidden="true"
        />
        <div className="flex items-center justify-between border-b border-[#D7E3D9] px-5 py-4">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[#1B6B3A]" aria-hidden="true" />
            <h2
              id="add-customer-title"
              className="font-display text-lg font-bold text-[#142319]"
            >
              Add New Customer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#4B5E50] hover:bg-[#EAF2EC]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 pb-safe">
          <div>
            <label
              htmlFor="new-customer-name"
              className="block text-sm font-medium text-[#142319] mb-1.5"
            >
              Customer name
            </label>
            <input
              ref={inputRef}
              id="new-customer-name"
              type="text"
              value={name}
              maxLength={MAX_CUSTOMER_NAME_LENGTH}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Bismi, Malabar, Fresh Mart"
              className={`min-h-[44px] w-full rounded-lg border bg-white px-3.5 text-sm text-[#142319] placeholder:text-[#6E8273] focus:outline-none focus:ring-2 ${
                error
                  ? 'border-[#B4322B] focus:border-[#B4322B] focus:ring-[#B4322B]/15'
                  : 'border-[#BCCDBD] focus:border-[#1B6B3A] focus:ring-[#1B6B3A]/20'
              }`}
            />
            {error ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#B4322B]">
                {error}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-[#4B5E50]">
                Saved permanently on this device. Existing customers and orders stay unchanged.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] rounded-lg border border-[#BCCDBD] bg-white px-4 text-sm font-medium text-[#142319] hover:bg-[#EAF2EC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[46px] flex-1 rounded-lg bg-[#1B6B3A] px-4 text-sm font-semibold text-white hover:bg-[#14532D]"
            >
              Save Customer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
