import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Headphones, Lamp, Keyboard, BookOpen, Coffee, Package, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { productService } from '../services/productService';
import { useResource } from '../hooks/useResource';
import { Resource, Empty, PageHeading } from '../components/UI';
import { ProductCard } from '../components/ProductCard';
import { ProductArt } from '../components/ProductArt';
import { category, categories, money } from '../utils/format';
import { useShop } from '../context/ShopContext';

const icons = [Headphones, Lamp, Keyboard, BookOpen, Coffee, Package];
export function Home() {
  const products = useResource(productService.all);
  return <div className="shell home">
    <section className="hero"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line"/> THE EVERYDAY COLLECTION</div>
      <h1>Find your everyday, <em>refined.</em></h1>
      <p>Explore a considered collection of useful goods for your desk, your home, and everything in between.</p>
      <div className="hero-actions"><Link className="btn primary" to="/products">Shop the collection <ArrowRight size={18}/></Link><Link className="text-link" to="/products?sort=available">Explore in-stock picks <ArrowUpRight size={16}/></Link></div>
    </div><div className="hero-art"><img src="/hero-studio.svg" alt="Illustrated still life of a desk lamp, books and a ceramic vessel"/><span className="art-caption">STUDIO SERIES / 01</span></div></section>
    <section className="section"><div className="section-heading"><div><div className="eyebrow">Browse by interest</div><h2>Shop categories</h2></div><Link className="text-link" to="/products">View all <ArrowRight size={16}/></Link></div>
      <div className="category-grid">{categories.map((c,i) => { const Icon = icons[i]; return <Link className={'category-tile category-'+i} key={c} to={'/products?category='+c}><span className="category-icon"><Icon size={23}/></span><strong>{c}</strong><ArrowUpRight size={15}/></Link>; })}</div>
    </section>
    <section className="section featured"><div className="section-heading"><div><div className="eyebrow">From the collection</div><h2>Featured products</h2></div><Link className="text-link" to="/products">See all products <ArrowRight size={16}/></Link></div>
      <Resource resource={products}>{data => data.length ? <div className="product-grid">{data.slice(0,4).map(p => <ProductCard key={p.id} product={p}/>)}</div> : <Empty title="The collection is being prepared" to="/dashboard/products" action="Manage products"/>}</Resource>
    </section>
    <Resource resource={products}>{data => {
      const pick = data.find(p => p.quantity > 0);
      return pick && <section className="collection-banner section"><div><div className="eyebrow">Featured offers</div><h2>In-stock spotlight</h2><p>{pick.name} · {money(pick.price)}</p></div>
        <Link className="btn primary" to={'/products/'+pick.id}>View product <ArrowRight size={17}/></Link></section>;
    }}</Resource>
  </div>;
}
export function Products() {
  const resource = useResource(productService.all);
  const [params,setParams] = useSearchParams();
  const q = params.get('q') || '', selected = params.get('category') || '', sort = params.get('sort') || 'default';
  function change(key, value) { const next = new URLSearchParams(params); value ? next.set(key,value) : next.delete(key); setParams(next, {replace:true}); }
  const filtered = useMemo(() => {
    let list = (resource.data || []).filter(p => (!selected || category(p.name) === selected) && (!q || (p.name+' '+p.description).toLowerCase().includes(q.toLowerCase())));
    if (sort === 'price-low') list.sort((a,b) => a.price-b.price);
    if (sort === 'price-high') list.sort((a,b) => b.price-a.price);
    if (sort === 'name') list.sort((a,b) => a.name.localeCompare(b.name));
    if (sort === 'available') list = list.filter(p => p.quantity > 0);
    return list;
  }, [resource.data,selected,q,sort]);
  return <div className="shell page"><PageHeading eyebrow="The collection" title="Shop products">Browse the latest goods available in the market.</PageHeading>
    <div className="filter-bar"><input aria-label="Search collection" placeholder="Search products…" value={q} onChange={e => change('q',e.target.value)}/>
      <select aria-label="Category" value={selected} onChange={e => change('category',e.target.value)}><option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}</select>
      <select aria-label="Sort products" value={sort} onChange={e => change('sort',e.target.value)}><option value="default">Recommended</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name</option><option value="available">In stock only</option></select></div>
    <Resource resource={resource}>{() => <><p className="result-count">{filtered.length} products</p>{filtered.length ? <div className="product-grid">{filtered.map(p => <ProductCard key={p.id} product={p}/>)}</div> : <Empty title="No matching products">Try a different search or category.</Empty>}</>}</Resource>
  </div>;
}
export function ProductDetails() {
  const { id } = useParams(); const resource = useResource(() => productService.one(id),[id]);
  const [quantity,setQuantity] = useState(1); const { addToCart } = useShop(); const navigate = useNavigate();
  return <div className="shell page"><Link className="text-link back-link" to="/products">← Back to products</Link>
    <Resource resource={resource}>{p => <div className="detail-grid"><div className="detail-art"><ProductArt name={p.name}/></div><div className="detail-copy">
      <div className="eyebrow">{category(p.name)}</div><h1>{p.name}</h1><div className="detail-price">{money(p.price)}</div><p>{p.description}</p>
      <p className={p.quantity ? 'stock' : 'out-stock'}>{p.quantity ? p.quantity+' available' : 'Out of stock'}</p>
      <div className="inline-actions"><div className="stepper"><button aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(quantity-1)}><Minus size={16}/></button><span>{quantity}</span><button aria-label="Increase quantity" disabled={quantity >= p.quantity} onClick={() => setQuantity(quantity+1)}><Plus size={16}/></button></div>
      <button className="btn primary" disabled={!p.quantity} onClick={() => addToCart(p,quantity)}><ShoppingBag size={18}/> Add to cart</button>
      <button className="btn secondary" disabled={!p.quantity} onClick={() => { if (addToCart(p,quantity)) navigate('/checkout'); }}>Buy now</button></div>
    </div></div>}</Resource></div>;
}
export function Cart() {
  const { cart, changeQuantity, remove } = useShop();
  const total = cart.reduce((sum,i) => sum+Number(i.price)*i.quantity,0);
  return <div className="shell page"><PageHeading eyebrow="Your shopping bag" title="Cart">Review your items before checkout.</PageHeading>
    {!cart.length ? <Empty title="Your cart is empty" to="/products" action="Browse products"/> :
    <div className="two-column"><div className="panel cart-list">{cart.map(i => <div className="cart-row" key={i.id}><ProductArt name={i.name} className="cart-art"/>
      <div className="cart-description"><Link to={'/products/'+i.id}>{i.name}</Link><span>{money(i.price)} each</span></div>
      <div className="stepper"><button aria-label="Decrease quantity" disabled={i.quantity <= 1} onClick={() => changeQuantity(i.id,i.quantity-1)}><Minus size={15}/></button><span>{i.quantity}</span><button aria-label="Increase quantity" disabled={i.quantity >= i.stock} onClick={() => changeQuantity(i.id,i.quantity+1)}><Plus size={15}/></button></div>
      <strong>{money(i.price*i.quantity)}</strong><button className="icon-button" aria-label={'Remove '+i.name} onClick={() => remove(i.id)}><Trash2 size={18}/></button>
    </div>)}</div><aside className="panel summary"><h2>Order summary</h2><div className="summary-line"><span>Items</span><span>{cart.reduce((n,i) => n+i.quantity,0)}</span></div><div className="summary-line total"><strong>Total</strong><strong>{money(total)}</strong></div><Link className="btn primary full" to="/checkout">Continue to checkout <ArrowRight size={17}/></Link><Link className="text-link" to="/products">Continue shopping</Link></aside></div>}
  </div>;
}

