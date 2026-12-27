import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Plus } from 'lucide-react';
import { ProductArt } from './ProductArt';
import { useShop } from '../context/ShopContext';
import { category, money } from '../utils/format';
export function ProductCard({ product: p }) {
  const { addToCart } = useShop();
  return <article className="product-card"><Link to={'/products/'+p.id} className="product-image"><ProductArt name={p.name}/><span className="image-arrow"><ArrowUpRight size={17}/></span></Link>
    <div className="product-info"><div className="product-meta"><span>{category(p.name)}</span><span className={p.quantity > 0 ? 'stock' : 'out-stock'}>{p.quantity > 0 ? 'In stock' : 'Out of stock'}</span></div>
    <Link className="product-title" to={'/products/'+p.id}>{p.name}</Link><p className="product-description">{p.description}</p><div className="product-bottom"><strong>{money(p.price)}</strong>
    <button className="round-add" disabled={!p.quantity} onClick={() => addToCart(p)} aria-label={'Add '+p.name+' to cart'}><Plus size={19}/></button></div></div></article>;
}

