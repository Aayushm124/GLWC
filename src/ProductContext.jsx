import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  collection, onSnapshot, addDoc, updateDoc,
  deleteDoc, doc, setDoc, getDoc
} from 'firebase/firestore';
import { db } from './firebase';

const ProductContext = createContext();

// Address of the admin page. This is not a lock: the lock is the Firebase login
// (useOwnerAuth.js) together with firestore.rules.
const ADMIN_SECRET_PATH = process.env.REACT_APP_ADMIN_PATH;

export { ADMIN_SECRET_PATH };

export function ProductProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [carousel, setCarousel] = useState({ new: [], bestseller: [], handpicked: [] });
  const [loading, setLoading] = useState(true);

  // ── Listen to Firestore products in real time ──
 useEffect(() => {
  const unsub = onSnapshot(
    collection(db, 'products'),
    { includeMetadataChanges: false },
    snapshot => {
      // ✅ Removed fromCache check — always render whatever Firestore gives us
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setProducts(data);
      setLoading(false);
    },
    error => {
      // ✅ Added error handler — won't silently fail under load
      console.error('Firestore snapshot error:', error);
      setLoading(false); // stop spinner so admin sees the empty state, not infinite loading
    }
  );
  return () => unsub();
}, []);

  // ── Listen to Firestore carousel in real time ──
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'carousel', 'data'), snap => {
      if (snap.exists()) setCarousel(snap.data());
    });
    return () => unsub();
  }, []);

  // ── Products CRUD ──
const addProduct = async (product) => {
  const { id, ...productWithoutId } = product;
  await addDoc(collection(db, 'products'), {
    ...productWithoutId,
    price: Number(product.price),
    old: Number(product.old),
    badges: product.badges || [],
    colors: product.colors || ['#daa532'],
    createdAt: Date.now(),
  });
};

  const updateProduct = async (id, updated) => {
    await updateDoc(doc(db, 'products', id), {
      ...updated,
      price: Number(updated.price),
      old: Number(updated.old),
    });
  };

  const deleteProduct = async (id) => {
    await deleteDoc(doc(db, 'products', id));
    setProducts(prev => prev.filter(p => p.id !== id));
  };

  // ── Carousel CRUD ──
  const addCarouselItem = async (tab, item) => {
    const newItem = { ...item, id: Date.now(), price: Number(item.price) };
    const updated = { ...carousel, [tab]: [newItem, ...(carousel[tab] || [])] };
    await setDoc(doc(db, 'carousel', 'data'), updated);
  };

  const updateCarouselItem = async (tab, id, updated) => {
    const updatedList = carousel[tab].map(i =>
      i.id === id ? { ...i, ...updated, price: Number(updated.price) } : i
    );
    await setDoc(doc(db, 'carousel', 'data'), { ...carousel, [tab]: updatedList });
  };

  const deleteCarouselItem = async (tab, id) => {
    const updatedList = carousel[tab].filter(i => i.id !== id);
    await setDoc(doc(db, 'carousel', 'data'), { ...carousel, [tab]: updatedList });
  };

  return (
    <ProductContext.Provider value={{
      products, addProduct, updateProduct, deleteProduct,
      carousel, addCarouselItem, updateCarouselItem, deleteCarouselItem,
      loading,
    }}>
      {children}
    </ProductContext.Provider>
  );
}

export function useProducts() { return useContext(ProductContext); }
