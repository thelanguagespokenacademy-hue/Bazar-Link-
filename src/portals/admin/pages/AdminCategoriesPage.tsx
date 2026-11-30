import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../../shared/firebase';
import {
  STUDIO_IMAGES,
  type CategoryDoc,
  type CategoryIconName,
} from '../../../shared/types';
import { generateSafeId } from '../../../shared/utils';

interface AdminCategoriesPageProps {
  categories: CategoryDoc[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const ICONS: CategoryIconName[] = [
  'Smartphone',
  'Shirt',
  'Headphones',
  'Laptop',
  'Watch',
  'ShoppingBag',
  'Package',
];

const CATEGORY_IMAGES = [
  { label: 'Mobiles', url: STUDIO_IMAGES.mobileFlagship },
  { label: 'Cloths', url: STUDIO_IMAGES.clothsHoodie },
  { label: 'Airbuds', url: STUDIO_IMAGES.airbudsPro },
];

export function AdminCategoriesPage({ categories, onNotify }: AdminCategoriesPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryDoc | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>('Smartphone');
  const [image, setImage] = useState<string>(STUDIO_IMAGES.mobileFlagship);
  const [active, setActive] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...categories].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [categories],
  );

  function openAdd() {
    setEditing(null);
    setName('');
    setIcon('Package');
    setImage(STUDIO_IMAGES.mobileFlagship);
    setActive(true);
    setModalOpen(true);
  }

  function openEdit(cat: CategoryDoc) {
    setEditing(cat);
    setName(cat.name);
    setIcon(cat.icon);
    setImage(cat.image);
    setActive(cat.active);
    setModalOpen(true);
  }

  async function handleSave() {
    if (name.trim().length < 2) {
      onNotify('error', 'Category name must be at least 2 characters.');
      return;
    }

    const id = editing ? editing.id : generateSafeId('cat');
    setBusyId(id);
    try {
      if (editing) {
        await updateDoc(doc(db, 'categories', editing.id), {
          name: name.trim(),
          icon,
          image: image.trim(),
          active,
          updatedAt: serverTimestamp(),
        });
        onNotify('success', `Category "${name.trim()}" updated.`);
      } else {
        const nextOrder = sorted.length > 0 ? Math.max(...sorted.map((c) => c.order)) + 1 : 1;
        await setDoc(doc(db, 'categories', id), {
          id,
          name: name.trim(),
          icon,
          image: image.trim(),
          order: nextOrder,
          active,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onNotify('success', `Category "${name.trim()}" added.`);
      }
      setModalOpen(false);
    } catch (error) {
      handleFirestoreError(
        error,
        editing ? OperationType.UPDATE : OperationType.CREATE,
        `categories/${id}`,
      );
    } finally {
      setBusyId(null);
    }
  }

  async function moveCategory(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sorted.length) return;
    const current = sorted[index];
    const swap = sorted[targetIndex];
    setBusyId(current.id);

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'categories', current.id), {
        order: swap.order,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'categories', swap.id), {
        order: current.order,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      onNotify('success', 'Category display order updated.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `categories/${current.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function toggleActive(cat: CategoryDoc) {
    setBusyId(cat.id);
    try {
      await updateDoc(doc(db, 'categories', cat.id), {
        active: !cat.active,
        updatedAt: serverTimestamp(),
      });
      onNotify('success', `${cat.name} ${!cat.active ? 'activated' : 'hidden'}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `categories/${cat.id}`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(cat: CategoryDoc) {
    setBusyId(cat.id);
    try {
      await deleteDoc(doc(db, 'categories', cat.id));
      onNotify('success', `Category "${cat.name}" deleted.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `categories/${cat.id}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Categories</h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Manage Mobiles, Cloths, Airbuds, and custom storefront categories with display ordering.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          New Category
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {sorted.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-zinc-800 bg-zinc-900/60 p-10 text-center text-sm text-zinc-500">
            No categories configured yet. Use Seed Default Catalog on Dashboard or click New Category.
          </div>
        ) : (
          sorted.map((cat, idx) => (
            <div
              key={cat.id}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4 flex items-center gap-4"
            >
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-zinc-800 border border-zinc-700 shrink-0">
                {cat.image && (
                  <img src={cat.image} alt={cat.name} className="w-full h-full object-cover" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-white truncate">{cat.name}</p>
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                      cat.active
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {cat.active ? 'Active' : 'Hidden'}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Order #{cat.order} · Icon: {cat.icon}
                </p>
                <div className="flex items-center gap-1.5 mt-3">
                  <button
                    type="button"
                    disabled={idx === 0 || busyId === cat.id}
                    onClick={() => moveCategory(idx, -1)}
                    aria-label="Move up"
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-300 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sorted.length - 1 || busyId === cat.id}
                    onClick={() => moveCategory(idx, 1)}
                    aria-label="Move down"
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-300 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busyId === cat.id}
                    onClick={() => toggleActive(cat)}
                    className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
                  >
                    {cat.active ? 'Hide' : 'Show'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    aria-label={`Edit ${cat.name}`}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busyId === cat.id}
                    onClick={() => handleDelete(cat)}
                    aria-label={`Delete ${cat.name}`}
                    className="p-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/60 text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">
                {editing ? 'Edit Category' : 'Create Category'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Smart Watches"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Icon</label>
                <select
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-indigo-500"
                >
                  {ICONS.map((ic) => (
                    <option key={ic} value={ic}>
                      {ic}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Cover Image URL</label>
                <input
                  type="text"
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs mb-2 focus:outline-none focus:border-indigo-500"
                />
                <div className="flex gap-1.5 flex-wrap">
                  {CATEGORY_IMAGES.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setImage(preset.url)}
                      className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-950 text-indigo-600"
                />
                Visible in Buyer Storefront
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Save Category
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
