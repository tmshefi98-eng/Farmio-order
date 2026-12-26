import { Lock, Pencil, Trash2, X } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { SHOPS } from '../../types/farmio';
import {
  MAX_CUSTOMER_NAME_LENGTH,
  validateRenameCustomerName,
} from '../../utils/farmioShops';

interface RenameCustomerModalProps {
  targetName: string | null;
  existingShops: readonly string[];
  onClose: () => void;
  onRename: (currentName: string, newName: string) => { ok: true } | { ok: false; error: string };
}

export function RenameCustomerModal({
  targetName,
  existingShops,
  onClose,
  onRename,
}: RenameCustomerModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!targetName) return;
    setName(targetName);
    setError('');
    const t = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 60);
    return () => window.clearTimeout(t);
  }, [targetName]);

  if (!targetName) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validateRenameCustomerName(targetName, name, existingShops);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    const res = onRename(targetName, check.name);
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
      aria-labelledby="rename-customer-title"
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
            <Pencil className="h-4 w-4 text-[#1B6B3A]" aria-hidden="true" />
            <h2
              id="rename-customer-title"
              className="font-display text-lg font-bold text-[#142319]"
            >
              Rename Customer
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
              htmlFor="rename-customer-input"
              className="block text-sm font-medium text-[#142319] mb-1.5"
            >
              New name for &ldquo;{targetName}&rdquo;
            </label>
            <input
              ref={inputRef}
              id="rename-customer-input"
              type="text"
              value={name}
              maxLength={MAX_CUSTOMER_NAME_LENGTH}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              className={`min-h-[44px] w-full rounded-lg border bg-white px-3.5 text-sm text-[#142319] focus:outline-none focus:ring-2 ${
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
                Confirming will update &ldquo;{targetName}&rdquo; across all saved and future orders.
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
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteCustomerConfirmModalProps {
  targetName: string | null;
  onClose: () => void;
  onConfirmDelete: (name: string) => void;
}

export function DeleteCustomerConfirmModal({
  targetName,
  onClose,
  onConfirmDelete,
}: DeleteCustomerConfirmModalProps) {
  if (!targetName) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#142319]/45 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-customer-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-white shadow-xl animate-sheet-up p-5 space-y-4 pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="mx-auto -mt-2 h-1 w-10 rounded-full bg-[#BCCDBD] md:hidden"
          aria-hidden="true"
        />
        <div>
          <h2
            id="delete-customer-title"
            className="font-display text-lg font-bold text-[#142319]"
          >
            Are you sure you want to delete customer &ldquo;{targetName}&rdquo;?
          </h2>
          <p className="mt-1.5 text-sm text-[#4B5E50]">
            This will remove <strong className="text-[#142319]">{targetName}</strong> from your
            customer selection list. Existing built-in shops and previous order history are not deleted.
          </p>
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] flex-1 rounded-lg border border-[#BCCDBD] bg-white px-4 text-sm font-medium text-[#142319] hover:bg-[#EAF2EC]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirmDelete(targetName);
              onClose();
            }}
            className="min-h-[46px] flex-1 rounded-lg bg-[#B4322B] px-4 text-sm font-semibold text-white hover:bg-[#962822]"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

interface ManageCustomersModalProps {
  open: boolean;
  customShops: readonly string[];
  onClose: () => void;
  onAddCustomer: () => void;
  onRequestRename: (name: string) => void;
  onRequestDelete: (name: string) => void;
}

export function ManageCustomersModal({
  open,
  customShops,
  onClose,
  onAddCustomer,
  onRequestRename,
  onRequestDelete,
}: ManageCustomersModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#142319]/45 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-customers-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-white shadow-xl max-h-[88vh] flex flex-col animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#BCCDBD] md:hidden"
          aria-hidden="true"
        />
        <div className="flex items-center justify-between border-b border-[#D7E3D9] px-5 py-4">
          <h2
            id="manage-customers-title"
            className="font-display text-lg font-bold text-[#142319]"
          >
            Manage Customers
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#4B5E50] hover:bg-[#EAF2EC]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#4B5E50]">
                Added Customers ({customShops.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAddCustomer();
                }}
                className="text-xs font-semibold text-[#1B6B3A] hover:underline"
              >
                + Add Customer
              </button>
            </div>
            {customShops.length === 0 ? (
              <p className="rounded-xl border border-[#D7E3D9] bg-[#F4F8F4] px-3.5 py-3 text-xs text-[#4B5E50]">
                No custom customers added yet.
              </p>
            ) : (
              <div className="divide-y divide-[#EAF2EC] rounded-xl border border-[#D7E3D9]">
                {customShops.map((shop) => (
                  <div
                    key={shop}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    <span className="font-medium text-sm text-[#142319] truncate">{shop}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onRequestRename(shop);
                        }}
                        aria-label={`Rename ${shop}`}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#BCCDBD] bg-white px-2.5 text-xs font-semibold text-[#142319] hover:bg-[#EAF2EC]"
                      >
                        <Pencil className="h-3 w-3 text-[#1B6B3A]" aria-hidden="true" />
                        <span>Rename</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onRequestDelete(shop);
                        }}
                        aria-label={`Delete ${shop}`}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#B4322B]/35 bg-white px-2.5 text-xs font-semibold text-[#B4322B] hover:bg-[#FBECEB]"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#4B5E50] mb-1.5">
              Existing 8 Shops (Protected)
            </h3>
            <p className="text-xs text-[#4B5E50] flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 shrink-0 text-[#6E8273]" aria-hidden="true" />
              <span>{SHOPS.join(', ')}</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
